package dz.benkadourkhaled.security.service.impl;

import dz.benkadourkhaled.security.config.KbProperties;
import dz.benkadourkhaled.security.config.SecurityUtils;
import dz.benkadourkhaled.security.entities.KbChunk;
import dz.benkadourkhaled.security.entities.KbDocument;
import dz.benkadourkhaled.security.exception.AdminResourceException;
import dz.benkadourkhaled.security.payload.response.KbChunkSummary;
import dz.benkadourkhaled.security.payload.response.KbDocumentSummary;
import dz.benkadourkhaled.security.payload.response.PageResponse;
import dz.benkadourkhaled.security.repository.KbChunkRepository;
import dz.benkadourkhaled.security.repository.KbDocumentRepository;
import dz.benkadourkhaled.security.service.KbDocumentService;
import dz.benkadourkhaled.security.service.KbIngestionScheduler;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.apache.pdfbox.Loader;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.pdmodel.encryption.InvalidPasswordException;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.Instant;
import java.util.HexFormat;
import java.util.Optional;
import java.util.UUID;

@Slf4j
@Service
@RequiredArgsConstructor
public class KbDocumentServiceImpl implements KbDocumentService {

    private static final long MAX_SIZE_BYTES = 20L * 1024 * 1024;

    private static final byte[] PDF_SIGNATURE = "%PDF-".getBytes(StandardCharsets.US_ASCII);

    private final KbDocumentRepository documentRepository;
    private final KbChunkRepository chunkRepository;
    private final KbIngestionScheduler ingestionScheduler;
    private final KbProperties properties;

    @Override
    @Transactional(readOnly = true)
    public PageResponse<KbDocumentSummary> search(int page, int size) {
        Pageable pageable = PageRequest.of(page, size, Sort.by(Sort.Direction.DESC, "createdAt"));
        Page<KbDocument> result = documentRepository.findAll(pageable);
        return PageResponse.of(
                result.getContent().stream().map(KbDocumentSummary::from).toList(),
                result.getTotalElements(), page, size);
    }

    @Override
    @Transactional
    public UploadResult upload(MultipartFile file) {
        if (file == null || file.isEmpty()) {
            throw AdminResourceException.badRequest("Fichier vide.");
        }
        if (file.getSize() > MAX_SIZE_BYTES) {
            throw AdminResourceException.payloadTooLarge("Fichier trop volumineux (20 Mo maximum).");
        }
        String declaredType = file.getContentType();
        if (declaredType == null || !declaredType.equalsIgnoreCase("application/pdf")) {
            throw AdminResourceException.badRequest("Seul le format PDF est accepté.");
        }

        byte[] bytes;
        try {
            bytes = file.getBytes();
        } catch (IOException e) {
            throw AdminResourceException.badRequest("Lecture du fichier impossible.");
        }
        if (bytes.length > MAX_SIZE_BYTES) {
            throw AdminResourceException.payloadTooLarge("Fichier trop volumineux (20 Mo maximum).");
        }
        if (!startsWithPdfSignature(bytes)) {
            throw AdminResourceException.badRequest("Le contenu n'est pas un PDF valide.");
        }

        String sha256 = sha256(bytes);
        Optional<KbDocument> existing = documentRepository.findBySha256(sha256);
        if (existing.isPresent()) {
            return new UploadResult(KbDocumentSummary.from(existing.get()), false);
        }

        int pages;
        try (PDDocument document = Loader.loadPDF(bytes)) {
            pages = document.getNumberOfPages();
        } catch (InvalidPasswordException e) {
            throw AdminResourceException.badRequest("PDF protégé par mot de passe : extraction impossible.");
        } catch (IOException e) {
            log.warn("PDF load failed: {}", e.getClass().getSimpleName());
            throw AdminResourceException.badRequest("PDF illisible ou corrompu.");
        }

        KbDocument document = KbDocument.builder()
                .fileName(safeFileName(file.getOriginalFilename()))
                .sha256(sha256)
                .mimeType("application/pdf")
                .sizeBytes((long) bytes.length)
                .pages(pages)
                .textChars(0)
                .status(KbDocument.STATUS_PROCESSING)
                .ingestionStatus(KbDocument.INGESTION_PENDING)
                .uploadedBy(SecurityUtils.currentUserId())
                .build();

        Path stored = storedPath(sha256);
        try {
            Files.createDirectories(stored.getParent());
            Files.write(stored, bytes);
            document = documentRepository.saveAndFlush(document);
        } catch (DataIntegrityViolationException race) {
            throw AdminResourceException.conflict("Import simultané du même fichier — réessayez.");
        } catch (IOException e) {
            throw new IllegalStateException("Impossible d'écrire le PDF sur le disque.", e);
        } catch (RuntimeException e) {
            deleteQuietly(stored);
            throw e;
        }

        ingestionScheduler.scheduleAfterCommit(document.getId());
        return new UploadResult(KbDocumentSummary.from(document), true);
    }

    @Override
    @Transactional
    public void delete(UUID id) {
        KbDocument document = documentRepository.findById(id)
                .orElseThrow(() -> AdminResourceException.notFound("Document introuvable."));
        chunkRepository.deleteByDocumentId(id);
        documentRepository.delete(document);
        documentRepository.flush();
        deleteQuietly(storedPath(document.getSha256()));
    }

    @Override
    @Transactional
    public KbDocumentSummary reindex(UUID id) {
        KbDocument document = documentRepository.findById(id)
                .orElseThrow(() -> AdminResourceException.notFound("Document introuvable."));
        chunkRepository.deleteByDocumentId(id);
        document.setChunkCount(0);
        document.setIndexedAt(null);
        document.setStatus(KbDocument.STATUS_PROCESSING);
        document.setIngestionStatus(KbDocument.INGESTION_PENDING);
        document.setErrorMessage(null);
        KbDocument saved = documentRepository.saveAndFlush(document);
        ingestionScheduler.scheduleAfterCommit(id);
        return KbDocumentSummary.from(saved);
    }

    @Override
    @Transactional
    public KbDocumentSummary updateApproval(UUID id, boolean approved, String visibility) {
        KbDocument document = documentRepository.findById(id)
                .orElseThrow(() -> AdminResourceException.notFound("Document introuvable."));
        document.setApproved(approved);
        if (visibility != null && !visibility.isBlank()) {
            String normalized = visibility.strip().toUpperCase();
            if (!KbDocument.VISIBILITY_INTERNAL.equals(normalized)
                    && !KbDocument.VISIBILITY_PUBLIC.equals(normalized)) {
                throw AdminResourceException.badRequest("Visibilité invalide (INTERNAL ou PUBLIC).");
            }
            document.setVisibility(normalized);
        }
        return KbDocumentSummary.from(documentRepository.saveAndFlush(document));
    }

    @Override
    @Transactional(readOnly = true)
    public PageResponse<KbChunkSummary> chunks(UUID id, int page, int size) {
        if (!documentRepository.existsById(id)) {
            throw AdminResourceException.notFound("Document introuvable.");
        }
        Pageable pageable = PageRequest.of(page, size,
                Sort.by(Sort.Direction.ASC, "page").and(Sort.by(Sort.Direction.ASC, "chunkIndex")));
        Page<KbChunk> result = chunkRepository.findByDocument_Id(id, pageable);
        return PageResponse.of(
                result.getContent().stream().map(KbChunkSummary::from).toList(),
                result.getTotalElements(), page, size);
    }

    private Path storedPath(String sha256) {
        return Path.of(properties.getStorageDir()).toAbsolutePath().normalize().resolve(sha256 + ".pdf");
    }

    private static boolean startsWithPdfSignature(byte[] bytes) {
        if (bytes.length < PDF_SIGNATURE.length) return false;
        for (int i = 0; i < PDF_SIGNATURE.length; i++) {
            if (bytes[i] != PDF_SIGNATURE[i]) return false;
        }
        return true;
    }

    private static String sha256(byte[] bytes) {
        try {
            return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(bytes));
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException("SHA-256 indisponible.", e);
        }
    }

    private static String safeFileName(String original) {
        if (original == null || original.isBlank()) return "document.pdf";
        String base = original.replace('\\', '/');
        int slash = base.lastIndexOf('/');
        if (slash >= 0) base = base.substring(slash + 1);
        base = base.strip();
        if (base.isEmpty()) base = "document.pdf";
        return base.length() > 255 ? base.substring(0, 255) : base;
    }

    private static void deleteQuietly(Path path) {
        try {
            Files.deleteIfExists(path);
        } catch (IOException e) {
            log.warn("KB file cleanup failed for {}: {}", path.getFileName(), e.getMessage());
        }
    }
}
