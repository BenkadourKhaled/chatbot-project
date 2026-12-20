package dz.benkadourkhaled.security.service;

import dz.benkadourkhaled.security.entities.KbDocument;
import dz.benkadourkhaled.security.repository.KbDocumentRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Component;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;

@Slf4j
@Component
@RequiredArgsConstructor
public class KbIngestionRecovery {

    private static final List<String> INTERMEDIATE = List.of(
            KbDocument.INGESTION_PENDING,
            KbDocument.INGESTION_EXTRACTING,
            KbDocument.INGESTION_OCR,
            KbDocument.INGESTION_CHUNKING,
            KbDocument.INGESTION_EMBEDDING);

    private final KbDocumentRepository documentRepository;
    private final KbIngestionService ingestionService;

    @EventListener(ApplicationReadyEvent.class)
    public void recoverStaleDocuments() {
        List<KbDocument> stale = documentRepository.findStale(
                INTERMEDIATE, Instant.now().minus(10, ChronoUnit.MINUTES));
        if (stale.isEmpty()) return;
        log.info("KB recovery: re-queueing {} stale document(s)", stale.size());
        stale.forEach(document -> ingestionService.ingestAsync(document.getId()));
    }
}
