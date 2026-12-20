package dz.benkadourkhaled.security.payload.response;

import dz.benkadourkhaled.security.entities.KbChunk;

import java.util.UUID;

public record KbChunkSummary(
        UUID id,
        int page,
        int chunkIndex,
        int tokenCount,
        int chars,
        String content) {

    public static KbChunkSummary from(KbChunk chunk) {
        String content = chunk.getContent() == null ? "" : chunk.getContent();
        return new KbChunkSummary(
                chunk.getId(),
                chunk.getPage(),
                chunk.getChunkIndex(),
                chunk.getTokenCount() == null ? 0 : chunk.getTokenCount(),
                content.length(),
                content);
    }
}
