package dz.benkadourkhaled.security.payload.response;

import dz.benkadourkhaled.security.entities.KbDocument;

import java.time.Instant;
import java.util.UUID;

public record KbDocumentSummary(
        UUID id,
        String fileName,
        String mimeType,
        long sizeBytes,
        int pages,
        int textChars,
        String status,
        String ingestionStatus,
        boolean approved,
        String visibility,
        boolean ocrUsed,
        int ocrPages,
        int chunkCount,
        Instant indexedAt,
        Instant createdAt) {

    public static KbDocumentSummary from(KbDocument document) {
        return new KbDocumentSummary(
                document.getId(),
                document.getFileName(),
                document.getMimeType(),
                document.getSizeBytes(),
                document.getPages(),
                document.getTextChars(),
                document.getStatus(),
                document.getIngestionStatus(),
                document.isApproved(),
                document.getVisibility(),
                document.isOcrUsed(),
                document.getOcrPages() == null ? 0 : document.getOcrPages(),
                document.getChunkCount() == null ? 0 : document.getChunkCount(),
                document.getIndexedAt(),
                document.getCreatedAt());
    }
}
