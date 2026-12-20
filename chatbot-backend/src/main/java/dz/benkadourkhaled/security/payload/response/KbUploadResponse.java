package dz.benkadourkhaled.security.payload.response;

public record KbUploadResponse(KbDocumentSummary document, boolean created) {
}
