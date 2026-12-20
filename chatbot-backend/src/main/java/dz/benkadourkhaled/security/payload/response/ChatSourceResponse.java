package dz.benkadourkhaled.security.payload.response;

import java.util.UUID;

public record ChatSourceResponse(
        String type,
        UUID id,
        String title,
        String snippet,
        Integer page,
        String fileName,
        boolean ocr,
        double score,
        String legalReference,
        String teleserviceLink) {
}
