package dz.benkadourkhaled.security.service.impl;

import dz.benkadourkhaled.security.config.KbProperties;
import dz.benkadourkhaled.security.entities.KbChunk;
import dz.benkadourkhaled.security.entities.KbDocument;
import dz.benkadourkhaled.security.service.KbChunkingService;
import dz.benkadourkhaled.security.service.PageText;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;

import java.util.ArrayList;
import java.util.List;
import java.util.regex.Pattern;

@Slf4j
@Service
@RequiredArgsConstructor
public class KbChunkingServiceImpl implements KbChunkingService {

    private static final Pattern SENTENCE_BOUNDARY =
            Pattern.compile("(?<=[.!?؟])\\s+|\\n{2,}");
    private static final Pattern WHITESPACE = Pattern.compile("[\\t\\x0B\\f\\r]+");
    private static final Pattern SPACES = Pattern.compile(" {2,}");
    private static final Pattern MANY_NEWLINES = Pattern.compile("\\n{3,}");

    private final KbProperties properties;

    @Override
    public List<KbChunk> chunk(KbDocument document, List<PageText> pages) {
        if (pages == null || pages.isEmpty()) return List.of();

        int max = Math.max(200, properties.getChunkSize());
        int overlap = Math.min(Math.max(0, properties.getChunkOverlap()), max / 2);
        int globalLimit = Math.max(1, properties.getMaxChunksPerDocument());

        List<KbChunk> chunks = new ArrayList<>();
        for (PageText page : pages) {
            String text = normalize(page.text());
            if (text.isEmpty()) continue;

            List<String> pieces = splitLongSentences(sentences(text), max);
            StringBuilder current = new StringBuilder();
            int index = 0;

            for (String piece : pieces) {
                if (!current.isEmpty()
                        && current.length() + 1 + piece.length() > max) {
                    chunks.add(build(document, page, index++, current.toString()));
                    if (chunks.size() >= globalLimit) {
                        log.warn("KB chunk limit reached for document {} ({} chunks)",
                                document.getId(), globalLimit);
                        return chunks;
                    }
                    String tail = tail(current.toString(), overlap);
                    current.setLength(0);
                    if (!tail.isEmpty()) current.append(tail).append(' ');
                }
                if (!current.isEmpty()) current.append(' ');
                current.append(piece);
            }

            if (!current.isEmpty()) {
                chunks.add(build(document, page, index, current.toString()));
                if (chunks.size() >= globalLimit) {
                    log.warn("KB chunk limit reached for document {} ({} chunks)",
                            document.getId(), globalLimit);
                    return chunks;
                }
            }
        }
        return chunks;
    }

    private static KbChunk build(KbDocument document, PageText page, int index, String content) {
        String clean = content.strip();
        return KbChunk.builder()
                .document(document)
                .page(page.pageNumber())
                .chunkIndex(index)
                .content(clean)
                .tokenCount(Math.max(1, clean.length() / 4))
                .build();
    }

    private static List<String> sentences(String text) {
        List<String> result = new ArrayList<>();
        for (String part : SENTENCE_BOUNDARY.split(text)) {
            String sentence = part.strip();
            if (!sentence.isEmpty()) result.add(sentence);
        }
        return result.isEmpty() ? List.of(text) : result;
    }

    private static List<String> splitLongSentences(List<String> sentences, int max) {
        List<String> result = new ArrayList<>();
        for (String sentence : sentences) {
            if (sentence.length() <= max) {
                result.add(sentence);
                continue;
            }
            StringBuilder current = new StringBuilder();
            for (String word : sentence.split("\\s+")) {
                if (!current.isEmpty() && current.length() + 1 + word.length() > max) {
                    result.add(current.toString());
                    current.setLength(0);
                }
                if (!current.isEmpty()) current.append(' ');
                current.append(word);
            }
            if (!current.isEmpty()) result.add(current.toString());
        }
        return result;
    }

    private static String tail(String text, int max) {
        if (max <= 0 || text.length() <= max) return text.strip();
        String tail = text.substring(text.length() - max);
        int space = tail.indexOf(' ');
        if (space >= 0 && space < tail.length() - 1) {
            tail = tail.substring(space + 1);
        }
        return tail.strip();
    }

    private static String normalize(String text) {
        if (text == null) return "";
        String normalized = text.replace("\r\n", "\n").replace('\r', '\n');
        normalized = WHITESPACE.matcher(normalized).replaceAll(" ");
        normalized = SPACES.matcher(normalized).replaceAll(" ");
        normalized = MANY_NEWLINES.matcher(normalized).replaceAll("\n\n");
        return normalized.strip();
    }
}
