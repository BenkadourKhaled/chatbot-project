package dz.benkadourkhaled.security.service;

import dz.benkadourkhaled.security.payload.response.ChatAnswerResponse;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.HexFormat;
import java.util.Locale;

@Slf4j
@Component
public class ChatAuditService {

    private static final int MAX_METADATA_CHARS = 80;

    public void answer(Long userId, String question, ChatAnswerResponse response) {
        String qaId = response.officialAnswers().isEmpty()
                ? "-"
                : response.officialAnswers().get(0).qaId().toString();
        String category = response.officialAnswers().isEmpty()
                ? "-"
                : metadata(response.officialAnswers().get(0).category());

        log.info("CHAT_AUDIT event=answer user={} qHash={} qChars={} lang={} mode={} "
                        + "qaId={} category={} sources={} latencyMs={}",
                user(userId),
                fingerprint(question),
                length(question),
                metadata(response.detectedLang()),
                metadata(response.answerMode()),
                qaId,
                category,
                response.sources().size(),
                response.latencyMs());
    }

    static String fingerprint(String question) {
        if (question == null || question.isBlank()) return "-";
        String normalized = question.strip()
                .replaceAll("\\s+", " ")
                .toLowerCase(Locale.ROOT);
        try {
            byte[] hash = MessageDigest.getInstance("SHA-256")
                    .digest(normalized.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(hash);
        } catch (NoSuchAlgorithmException e) {
            return "h" + Integer.toHexString(normalized.hashCode());
        }
    }

    private static String user(Long userId) {
        return userId == null ? "-" : userId.toString();
    }

    private static int length(String question) {
        return question == null ? 0 : question.length();
    }

    private static String metadata(String value) {
        if (value == null || value.isBlank()) return "-";
        String clean = value.strip()
                .replaceAll("[\\r\\n\\t]", "_")
                .replace(' ', '_');
        return clean.length() <= MAX_METADATA_CHARS
                ? clean
                : clean.substring(0, MAX_METADATA_CHARS);
    }
}
