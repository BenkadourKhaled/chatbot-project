package dz.benkadourkhaled.security.service.impl;

import dz.benkadourkhaled.security.config.KbProperties;
import dz.benkadourkhaled.security.entities.KbChunk;
import dz.benkadourkhaled.security.entities.KbDocument;
import dz.benkadourkhaled.security.service.PageText;
import org.junit.jupiter.api.Test;

import java.util.List;
import java.util.UUID;
import java.util.stream.Collectors;
import java.util.stream.IntStream;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

class KbChunkingServiceImplTest {

    @Test
    void neverCrossesPageBoundaries() {
        KbChunkingServiceImpl chunker = chunker(400, 60);
        KbDocument document = document();

        List<KbChunk> chunks = chunker.chunk(document, List.of(
                new PageText(1, "Première page. Deuxième phrase.", false),
                new PageText(2, "الجملة الأولى. الجملة الثانية؟", true)));

        assertEquals(2, chunks.size());
        assertEquals(1, chunks.get(0).getPage());
        assertEquals(0, chunks.get(0).getChunkIndex());
        assertEquals(2, chunks.get(1).getPage());
        assertEquals(0, chunks.get(1).getChunkIndex());
        assertEquals(document, chunks.get(0).getDocument());
    }

    @Test
    void splitsLongTextWithOverlapAndRespectsChunkSize() {
        KbChunkingServiceImpl chunker = chunker(200, 50);
        String paragraph = IntStream.rangeClosed(1, 60)
                .mapToObj(i -> "mot" + i)
                .collect(Collectors.joining(" "));

        List<KbChunk> chunks = chunker.chunk(document(), List.of(new PageText(1, paragraph, false)));

        assertTrue(chunks.size() > 1);
        for (KbChunk chunk : chunks) {
            assertTrue(chunk.getContent().length() <= 200,
                    () -> "chunk too long: " + chunk.getContent().length());
            assertTrue(chunk.getTokenCount() >= 1);
        }
    }

    @Test
    void ignoresBlankPagesAndReturnsEmptyForNoInput() {
        KbChunkingServiceImpl chunker = chunker(400, 60);

        assertTrue(chunker.chunk(document(), List.of()).isEmpty());
        assertTrue(chunker.chunk(document(), List.of(new PageText(1, "   \n\t ", false))).isEmpty());
    }

    @Test
    void keepsArabicSentenceBoundaries() {
        KbChunkingServiceImpl chunker = chunker(400, 60);

        List<KbChunk> chunks = chunker.chunk(document(),
                List.of(new PageText(1, "الجملة الأولى؟ الجملة الثانية.", false)));

        assertEquals(1, chunks.size());
        assertTrue(chunks.get(0).getContent().contains("الجملة الأولى"));
        assertFalse(chunks.get(0).getContent().isBlank());
    }

    private static KbChunkingServiceImpl chunker(int size, int overlap) {
        KbProperties properties = new KbProperties();
        properties.setChunkSize(size);
        properties.setChunkOverlap(overlap);
        properties.setMaxChunksPerDocument(100);
        return new KbChunkingServiceImpl(properties);
    }

    private static KbDocument document() {
        return KbDocument.builder()
                .id(UUID.randomUUID())
                .fileName("test.pdf")
                .build();
    }
}
