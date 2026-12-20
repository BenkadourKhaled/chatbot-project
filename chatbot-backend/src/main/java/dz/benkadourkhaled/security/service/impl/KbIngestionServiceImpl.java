package dz.benkadourkhaled.security.service.impl;

import dz.benkadourkhaled.security.config.KbProperties;
import dz.benkadourkhaled.security.entities.KbChunk;
import dz.benkadourkhaled.security.entities.KbDocument;
import dz.benkadourkhaled.security.repository.KbChunkRepository;
import dz.benkadourkhaled.security.repository.KbDocumentRepository;
import dz.benkadourkhaled.security.service.KbChunkingService;
import dz.benkadourkhaled.security.service.KbIngestionService;
import dz.benkadourkhaled.security.service.KbPdfExtractor;
import dz.benkadourkhaled.security.service.OllamaClient;
import dz.benkadourkhaled.security.service.VectorLiteral;
import lombok.extern.slf4j.Slf4j;
import org.apache.pdfbox.pdmodel.encryption.InvalidPasswordException;
import org.springframework.dao.DataAccessException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Slf4j
@Service
public class KbIngestionServiceImpl implements KbIngestionService {

    private final KbDocumentRepository documentRepository;
    private final KbChunkRepository chunkRepository;
    private final KbChunkingService chunkingService;
    private final KbPdfExtractor pdfExtractor;
    private final OllamaClient ollamaClient;
    private final KbProperties properties;
    private final JdbcTemplate jdbcTemplate;
    private final TransactionTemplate transaction;

    public KbIngestionServiceImpl(KbDocumentRepository documentRepository,
                                  KbChunkRepository chunkRepository,
                                  KbChunkingService chunkingService,
                                  KbPdfExtractor pdfExtractor,
                                  OllamaClient ollamaClient,
                                  KbProperties properties,
                                  JdbcTemplate jdbcTemplate,
                                  PlatformTransactionManager transactionManager) {
        this.documentRepository = documentRepository;
        this.chunkRepository = chunkRepository;
        this.chunkingService = chunkingService;
        this.pdfExtractor = pdfExtractor;
        this.ollamaClient = ollamaClient;
        this.properties = properties;
        this.jdbcTemplate = jdbcTemplate;
        this.transaction = new TransactionTemplate(transactionManager);
    }

    @Async("kbIngestionExecutor")
    @Override
    public void ingestAsync(UUID documentId) {
        ingestNow(documentId);
    }

    @Override
    public void ingestNow(UUID documentId) {
        KbDocument snapshot = transaction.execute(status -> begin(documentId));
        if (snapshot == null) {
            log.warn("KB ingestion skipped: document {} not found", documentId);
            return;
        }
        try {
            process(documentId, snapshot.getSha256());
        } catch (Exception e) {
            fail(documentId, e);
        }
    }

    private KbDocument begin(UUID documentId) {
        Optional<KbDocument> found = documentRepository.findById(documentId);
        if (found.isEmpty()) return null;
        KbDocument document = found.get();
        document.setIngestionStatus(KbDocument.INGESTION_EXTRACTING);
        document.setStatus(KbDocument.STATUS_PROCESSING);
        document.setErrorMessage(null);
        return document;
    }

    private void process(UUID documentId, String sha256) throws IOException {
        Path path = Path.of(properties.getStorageDir()).toAbsolutePath().normalize()
                .resolve(sha256 + ".pdf");
        if (!Files.isReadable(path)) {
            throw new IllegalStateException("Fichier PDF introuvable sur le disque.");
        }

        KbPdfExtractor.Extraction extraction;
        try {
            extraction = pdfExtractor.extract(path);
        } catch (InvalidPasswordException e) {
            throw new IllegalStateException("PDF protégé par mot de passe.");
        }

        if (extraction.isEmpty()) {
            finishEmpty(documentId, extraction);
            return;
        }

        KbDocument reference = new KbDocument();
        reference.setId(documentId);
        List<KbChunk> chunks = chunkingService.chunk(reference, extraction.pages());
        if (chunks.isEmpty()) {
            finishEmpty(documentId, extraction);
            return;
        }

        List<ChunkToEmbed> saved = transaction.execute(status -> saveChunks(documentId, extraction, chunks));
        if (saved == null || saved.isEmpty()) {
            finishEmpty(documentId, extraction);
            return;
        }

        int embedded = embedAll(saved);
        finishReady(documentId, extraction, saved.size(), embedded);
    }

    private List<ChunkToEmbed> saveChunks(UUID documentId,
                                         KbPdfExtractor.Extraction extraction,
                                         List<KbChunk> chunks) {
        KbDocument document = documentRepository.findById(documentId)
                .orElseThrow(() -> new IllegalStateException("Document supprimé pendant l'ingestion."));
        chunkRepository.deleteByDocumentId(documentId);

        List<KbChunk> entities = new ArrayList<>(chunks.size());
        for (KbChunk chunk : chunks) {
            entities.add(KbChunk.builder()
                    .document(document)
                    .page(chunk.getPage())
                    .chunkIndex(chunk.getChunkIndex())
                    .content(chunk.getContent())
                    .tokenCount(chunk.getTokenCount())
                    .build());
        }
        chunkRepository.saveAll(entities);
        chunkRepository.flush();

        document.setIngestionStatus(KbDocument.INGESTION_EMBEDDING);
        document.setStatus(KbDocument.STATUS_PROCESSING);
        document.setPages(extraction.pages().size());
        document.setTextChars(extraction.textChars());
        document.setOcrUsed(extraction.ocrPages() > 0);
        document.setOcrPages(extraction.ocrPages());
        document.setChunkCount(entities.size());

        List<ChunkToEmbed> result = new ArrayList<>(entities.size());
        for (KbChunk entity : entities) {
            result.add(new ChunkToEmbed(entity.getId(), entity.getContent()));
        }
        return result;
    }

    private int embedAll(List<ChunkToEmbed> chunks) {
        if (!properties.isEmbeddingEnabled()) {
            log.info("KB embeddings disabled: {} chunk(s) indexed for full-text only", chunks.size());
            return 0;
        }
        int batchSize = Math.max(1, properties.getEmbeddingBatchSize());
        int embedded = 0;

        for (int from = 0; from < chunks.size(); from += batchSize) {
            if (!ollamaClient.isEmbeddingAvailable()) break;
            List<ChunkToEmbed> batch = chunks.subList(from, Math.min(from + batchSize, chunks.size()));
            List<String> texts = batch.stream().map(ChunkToEmbed::content).toList();
            List<Optional<float[]>> vectors = ollamaClient.embedBatch(texts);

            try {
                Integer updated = transaction.execute(status -> writeVectors(batch, vectors));
                embedded += updated == null ? 0 : updated;
            } catch (DataAccessException e) {
                log.warn("KB vector write failed (full-text index remains usable): {}",
                        e.getClass().getSimpleName());
                break;
            }
        }
        return embedded;
    }

    private int writeVectors(List<ChunkToEmbed> batch, List<Optional<float[]>> vectors) {
        int updated = 0;
        for (int i = 0; i < batch.size(); i++) {
            Optional<float[]> vector = i < vectors.size() ? vectors.get(i) : Optional.empty();
            if (vector.isEmpty()) continue;
            updated += jdbcTemplate.update(
                    "update kb_chunks set embedding = ?::vector where id = ?",
                    VectorLiteral.of(vector.get()), batch.get(i).id());
        }
        return updated;
    }

    private void finishEmpty(UUID documentId, KbPdfExtractor.Extraction extraction) {
        transaction.executeWithoutResult(status -> documentRepository.findById(documentId).ifPresent(document -> {
            document.setStatus(KbDocument.STATUS_EMPTY_TEXT);
            document.setIngestionStatus(KbDocument.INGESTION_DONE);
            document.setPages(extraction.pages().size());
            document.setTextChars(0);
            document.setOcrUsed(extraction.ocrPages() > 0);
            document.setOcrPages(extraction.ocrPages());
            document.setChunkCount(0);
            document.setIndexedAt(Instant.now());
            document.setErrorMessage(null);
        }));
        log.info("KB ingestion finished EMPTY_TEXT for document {}", documentId);
    }

    private void finishReady(UUID documentId,
                             KbPdfExtractor.Extraction extraction,
                             int chunkCount,
                             int embedded) {
        boolean partial = properties.isEmbeddingEnabled() && embedded < chunkCount;
        transaction.executeWithoutResult(status -> documentRepository.findById(documentId).ifPresent(document -> {
            document.setStatus(partial ? KbDocument.STATUS_PARTIAL : KbDocument.STATUS_READY);
            document.setIngestionStatus(KbDocument.INGESTION_DONE);
            document.setPages(extraction.pages().size());
            document.setTextChars(extraction.textChars());
            document.setOcrUsed(extraction.ocrPages() > 0);
            document.setOcrPages(extraction.ocrPages());
            document.setChunkCount(chunkCount);
            document.setIndexedAt(Instant.now());
            document.setErrorMessage(partial
                    ? "Index vectoriel incomplet (" + embedded + "/" + chunkCount + ")."
                    : null);
        }));
        log.info("KB ingestion finished for document {}: {} chunk(s), {} embedded",
                documentId, chunkCount, embedded);
    }

    private void fail(UUID documentId, Exception exception) {
        String message = shortMessage(exception);
        transaction.executeWithoutResult(status -> documentRepository.findById(documentId).ifPresent(document -> {
            document.setStatus(KbDocument.STATUS_FAILED);
            document.setIngestionStatus(KbDocument.INGESTION_FAILED);
            document.setErrorMessage(message);
        }));
        log.warn("KB ingestion failed for document {}: {}", documentId, message);
    }

    private static String shortMessage(Exception exception) {
        String message = exception.getMessage();
        String value = exception.getClass().getSimpleName()
                + (message == null || message.isBlank() ? "" : ": " + message);
        value = value.replaceAll("\\s+", " ").strip();
        return value.length() > 300 ? value.substring(0, 300) : value;
    }

    private record ChunkToEmbed(UUID id, String content) {
    }
}
