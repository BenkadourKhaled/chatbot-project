package dz.benkadourkhaled.security.service;

import java.util.UUID;

public record ChunkHit(
        UUID chunkId,
        UUID documentId,
        String fileName,
        String visibility,
        boolean ocr,
        int page,
        int chunkIndex,
        String content,
        double score) {
}
