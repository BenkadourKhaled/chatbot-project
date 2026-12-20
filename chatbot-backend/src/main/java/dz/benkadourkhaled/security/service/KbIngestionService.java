package dz.benkadourkhaled.security.service;

import java.util.UUID;

public interface KbIngestionService {

    void ingestAsync(UUID documentId);

    void ingestNow(UUID documentId);
}
