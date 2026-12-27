package dz.benkadourkhaled.security.config;

import org.junit.jupiter.api.Test;
import org.springframework.security.core.userdetails.User;
import org.springframework.security.core.userdetails.UserDetails;

import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.atomic.AtomicLong;
import java.util.function.Function;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotSame;
import static org.junit.jupiter.api.Assertions.assertSame;
import static org.junit.jupiter.api.Assertions.assertThrows;

class AuthenticatedUserCacheTest {

    private static UserDetails fake(String subject) {
        return User.withUsername(subject).password("x").roles("USER").build();
    }

    private final AtomicLong now = new AtomicLong(1_000L);
    private final AuthenticatedUserCache cache = new AuthenticatedUserCache(100L, now::get);

    @Test
    void burstLoadsOnceWithinTtl() {
        AtomicInteger loads = new AtomicInteger();
        Function<String, UserDetails> loader = s -> {
            loads.incrementAndGet();
            return fake(s);
        };
        UserDetails first = cache.get("a@demo.example", loader);
        UserDetails second = cache.get("a@demo.example", loader);
        assertSame(first, second);
        assertEquals(1, loads.get(), "a burst of requests must load the user once");
    }

    @Test
    void ttlExpiryReloads() {
        AtomicInteger loads = new AtomicInteger();
        Function<String, UserDetails> loader = s -> fake(s + "#" + loads.incrementAndGet());
        UserDetails fresh = cache.get("a@demo.example", loader);
        now.addAndGet(101L); // past the 100 ms TTL
        UserDetails reloaded = cache.get("a@demo.example", loader);
        assertEquals(2, loads.get());
        assertNotSame(fresh, reloaded);
        assertSame(reloaded, cache.get("a@demo.example", loader)); // fresh again for the next window
    }

    @Test
    void evictForcesImmediateReload() {
        AtomicInteger loads = new AtomicInteger();
        Function<String, UserDetails> loader = s -> fake(s + "#" + loads.incrementAndGet());
        UserDetails first = cache.get("a@demo.example", loader);
        cache.evict("a@demo.example");
        UserDetails second = cache.get("a@demo.example", loader);
        assertEquals(2, loads.get());
        assertNotSame(first, second);
        assertEquals("a@demo.example#2", second.getUsername(), "a write evicts, the next request reloads fresh");
    }

    @Test
    void failedLoadIsNotCached() {
        AtomicInteger loads = new AtomicInteger();
        Function<String, UserDetails> flaky = s -> {
            if (loads.incrementAndGet() == 1) {
                throw new IllegalStateException("transient failure");
            }
            return fake(s);
        };
        assertThrows(IllegalStateException.class, () -> cache.get("a@demo.example", flaky));
        assertEquals("a@demo.example", cache.get("a@demo.example", flaky).getUsername(),
                "the next request retries after a failed load");
        assertEquals(2, loads.get());
    }
}
