package dz.benkadourkhaled.security.service;

import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

import java.util.UUID;

@Component
public class KbIngestionScheduler {

    private final KbIngestionService ingestionService;

    public KbIngestionScheduler(KbIngestionService ingestionService) {
        this.ingestionService = ingestionService;
    }

    public void scheduleAfterCommit(UUID documentId) {
        if (TransactionSynchronizationManager.isSynchronizationActive()) {
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                @Override
                public void afterCommit() {
                    ingestionService.ingestAsync(documentId);
                }
            });
        } else {
            ingestionService.ingestAsync(documentId);
        }
    }
}
