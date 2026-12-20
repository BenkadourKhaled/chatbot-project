package dz.benkadourkhaled.security.service;

import dz.benkadourkhaled.security.exception.AdminResourceException;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

class ChatRateLimiterTest {

    @Test
    void allowsTwentyQuestionsPerMinuteThenRejects() {
        ChatRateLimiter limiter = new ChatRateLimiter();
        for (int i = 0; i < 20; i++) {
            assertDoesNotThrow(() -> limiter.check(1L, "127.0.0.1"));
        }

        AdminResourceException error = assertThrows(AdminResourceException.class,
                () -> limiter.check(1L, "127.0.0.1"));
        assertEquals(429, error.getStatus().value());
    }

    @Test
    void countersArePerUser() {
        ChatRateLimiter limiter = new ChatRateLimiter();
        for (int i = 0; i < 20; i++) {
            limiter.check(1L, "127.0.0.1");
        }

        assertDoesNotThrow(() -> limiter.check(2L, "127.0.0.1"));
    }
}
