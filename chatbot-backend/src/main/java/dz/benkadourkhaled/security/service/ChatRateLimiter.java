package dz.benkadourkhaled.security.service;

import dz.benkadourkhaled.security.exception.AdminResourceException;
import org.springframework.stereotype.Component;

import java.time.Duration;
import java.time.Instant;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

@Component
public class ChatRateLimiter {

    private static final int MAX_REQUESTS = 20;
    private static final Duration WINDOW = Duration.ofMinutes(1);
    private static final int MAX_ENTRIES = 5_000;

    private final Map<String, Window> windows = new ConcurrentHashMap<>();

    public void check(Long userId, String remoteAddress) {
        String key = userId != null ? "u:" + userId : "ip:" + (remoteAddress == null ? "unknown" : remoteAddress);
        Instant now = Instant.now();

        if (windows.size() > MAX_ENTRIES) {
            windows.entrySet().removeIf(entry -> now.isAfter(entry.getValue().start().plus(WINDOW)));
        }

        Window updated = windows.compute(key, (ignored, current) -> {
            if (current == null || now.isAfter(current.start().plus(WINDOW))) {
                return new Window(now, 1);
            }
            return new Window(current.start(), current.count() + 1);
        });
        if (updated.count() > MAX_REQUESTS) {
            throw AdminResourceException.tooManyRequests(
                    "Trop de questions envoyées. Réessayez dans une minute.");
        }
    }

    private record Window(Instant start, int count) {
    }
}
