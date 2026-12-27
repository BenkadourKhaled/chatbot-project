package dz.benkadourkhaled.security.service;

import ch.qos.logback.classic.Logger;
import ch.qos.logback.classic.spi.ILoggingEvent;
import ch.qos.logback.core.read.ListAppender;
import dz.benkadourkhaled.security.payload.response.ChatAnswerResponse;
import org.junit.jupiter.api.Test;
import org.slf4j.LoggerFactory;

import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

class ChatAuditServiceTest {

    @Test
    void fingerprintIsStableAcrossCaseAndWhitespace() {
        assertEquals(
                ChatAuditService.fingerprint("Quel   est le délai ?"),
                ChatAuditService.fingerprint(" quel est le délai ? "));
    }

    @Test
    void fingerprintDoesNotContainTheQuestionText() {
        String question = "Mon numéro de compte est 123456789";
        String fingerprint = ChatAuditService.fingerprint(question);

        assertEquals(64, fingerprint.length());
        assertFalse(fingerprint.contains("123456789"));
        assertTrue(fingerprint.matches("[0-9a-f]{64}"));
    }

    @Test
    void blankQuestionHasNoFingerprint() {
        assertEquals("-", ChatAuditService.fingerprint(null));
        assertEquals("-", ChatAuditService.fingerprint("   "));
    }

    @Test
    void auditNeverLogsRawQuestionOrAnswer() {
        Logger logger = (Logger) LoggerFactory.getLogger(ChatAuditService.class);
        ListAppender<ILoggingEvent> appender = new ListAppender<>();
        appender.start();
        logger.addAppender(appender);
        try {
            ChatAnswerResponse response = new ChatAnswerResponse(
                    "Réponse confidentielle", "OFFICIAL_QA", "fr",
                    List.of(), List.of(), List.of(), "disclaimer", 12);
            new ChatAuditService().answer(7L, "Mon numéro de compte est 123456789", response);

            assertEquals(1, appender.list.size());
            String line = appender.list.get(0).getFormattedMessage();
            assertTrue(line.contains("event=answer"));
            assertTrue(line.contains("qHash="));
            assertFalse(line.contains("123456789"));
            assertFalse(line.contains("Réponse confidentielle"));
        } finally {
            logger.detachAppender(appender);
        }
    }
}
