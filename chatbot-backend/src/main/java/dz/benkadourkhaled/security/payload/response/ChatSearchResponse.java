package dz.benkadourkhaled.security.payload.response;

import java.util.List;

public record ChatSearchResponse(
        String detectedLang,
        List<ChatSourceResponse> sources,
        long total,
        int page,
        int size) {
}
