package dz.benkadourkhaled.security.config;

import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.stereotype.Component;

import java.util.concurrent.ConcurrentHashMap;
import java.util.function.Function;
import java.util.function.LongSupplier;

@Component
public class AuthenticatedUserCache {

    static final long DEFAULT_TTL_MILLIS = 5_000;

    private static final int MAX_ENTRIES = 1_000;

    private record CachedUser(UserDetails user, long stored) {}

    private final ConcurrentHashMap<String, CachedUser> entries = new ConcurrentHashMap<>();
    private final long ttlMillis;
    private final LongSupplier clock;

    public AuthenticatedUserCache() {
        this(DEFAULT_TTL_MILLIS, () -> System.nanoTime() / 1_000_000L);
    }

    AuthenticatedUserCache(long ttlMillis, LongSupplier clock) {
        this.ttlMillis = ttlMillis;
        this.clock = clock;
    }

    public UserDetails get(String subject, Function<String, UserDetails> loader) {
        CachedUser cached = entries.get(subject);
        if (cached != null && isFresh(cached)) {
            return cached.user();
        }
        if (cached != null) {
            entries.remove(subject, cached);
        }
        ensureCapacity();
        return entries
                .computeIfAbsent(subject, key -> new CachedUser(loader.apply(key), clock.getAsLong()))
                .user();
    }

    public void evict(String subject) {
        entries.remove(subject);
    }

    private boolean isFresh(CachedUser cached) {
        return clock.getAsLong() - cached.stored() < ttlMillis;
    }

    private void ensureCapacity() {
        if (entries.size() >= MAX_ENTRIES) {
            entries.clear();
        }
    }
}
