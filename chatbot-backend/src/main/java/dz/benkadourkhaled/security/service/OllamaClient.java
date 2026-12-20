package dz.benkadourkhaled.security.service;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import com.fasterxml.jackson.annotation.JsonProperty;
import dz.benkadourkhaled.security.config.AiProperties;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Collections;
import java.util.HexFormat;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;

@Slf4j
@Component
public class OllamaClient {

    private final AiProperties properties;
    private final RestClient restClient;

    private volatile Instant unavailableUntil = Instant.EPOCH;

    private final Map<String, CachedEmbedding> queryCache;

    public OllamaClient(AiProperties properties) {
        this.properties = properties;
        SimpleClientHttpRequestFactory factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(properties.getConnectTimeoutMs());
        factory.setReadTimeout(properties.getEmbeddingReadTimeoutMs());
        this.restClient = RestClient.builder()
                .baseUrl(properties.getBaseUrl())
                .requestFactory(factory)
                .build();
        int max = Math.max(16, properties.getQueryCacheSize());
        this.queryCache = Collections.synchronizedMap(new LinkedHashMap<>(max, 0.75f, true) {
            @Override
            protected boolean removeEldestEntry(Map.Entry<String, CachedEmbedding> eldest) {
                return size() > max;
            }
        });
    }

    public boolean isEmbeddingAvailable() {
        return Instant.now().isAfter(unavailableUntil);
    }

    public Optional<float[]> embedQuery(String text) {
        String key = cacheKey(text);
        if (key.isEmpty()) return Optional.empty();

        CachedEmbedding cached = queryCache.get(key);
        if (cached != null && cached.isFresh(properties.getQueryCacheTtlSeconds())) {
            return Optional.of(cached.vector());
        }

        Optional<float[]> vector = embedOne(text);
        vector.ifPresent(v -> queryCache.put(key, new CachedEmbedding(v, Instant.now())));
        return vector;
    }

    public Optional<float[]> embedOne(String text) {
        List<Optional<float[]>> result = embedBatch(List.of(text));
        return result.isEmpty() ? Optional.empty() : result.get(0);
    }

    public List<Optional<float[]>> embedBatch(List<String> texts) {
        if (texts == null || texts.isEmpty()) return List.of();
        if (!isEmbeddingAvailable()) {
            return emptyList(texts.size());
        }

        EmbedRequest request = new EmbedRequest(
                properties.getEmbeddingModel(),
                texts,
                true,
                Map.of("num_ctx", 512));

        try {
            EmbedResponse response = restClient.post()
                    .uri("/api/embed")
                    .body(request)
                    .retrieve()
                    .body(EmbedResponse.class);
            if (response == null || response.embeddings() == null
                    || response.embeddings().size() != texts.size()) {
                log.warn("Ollama embed: unexpected response size (expected {})", texts.size());
                return emptyList(texts.size());
            }
            List<Optional<float[]>> result = new ArrayList<>(texts.size());
            for (List<Double> raw : response.embeddings()) {
                float[] vector = toVector(raw);
                result.add(vector == null ? Optional.empty() : Optional.of(vector));
            }
            return result;
        } catch (RestClientException e) {
            markUnavailable();
            log.warn("Ollama embed unavailable: {}", e.getClass().getSimpleName());
            return emptyList(texts.size());
        }
    }

    public Optional<String> chat(String systemPrompt, String userPrompt) {
        if (!properties.isChatEnabled() || !isEmbeddingAvailable()) {
            return Optional.empty();
        }
        ChatRequest request = new ChatRequest(
                properties.getChatModel(),
                List.of(
                        new ChatMessage("system", systemPrompt),
                        new ChatMessage("user", userPrompt)),
                false,
                Map.of("temperature", 0.1, "num_predict", 400));

        try {
            ChatResponse response = restClient.post()
                    .uri("/api/chat")
                    .body(request)
                    .retrieve()
                    .body(ChatResponse.class);
            if (response == null || response.message() == null
                    || response.message().content() == null
                    || response.message().content().isBlank()) {
                return Optional.empty();
            }
            return Optional.of(response.message().content().strip());
        } catch (RestClientException e) {
            markUnavailable();
            log.warn("Ollama chat unavailable: {}", e.getClass().getSimpleName());
            return Optional.empty();
        }
    }

    public boolean ping() {
        try {
            restClient.get().uri("/api/tags").retrieve().toBodilessEntity();
            return true;
        } catch (RestClientException e) {
            return false;
        }
    }

    public boolean isChatEnabled() {
        return properties.isChatEnabled();
    }

    private void markUnavailable() {
        unavailableUntil = Instant.now().plusSeconds(30);
    }

    private float[] toVector(List<Double> raw) {
        if (raw == null || raw.size() != properties.getEmbeddingDimensions()) {
            return null;
        }
        float[] vector = new float[raw.size()];
        for (int i = 0; i < raw.size(); i++) {
            Double value = raw.get(i);
            if (value == null || !Double.isFinite(value)) return null;
            vector[i] = value.floatValue();
        }
        return vector;
    }

    private static List<Optional<float[]>> emptyList(int size) {
        List<Optional<float[]>> list = new ArrayList<>(size);
        for (int i = 0; i < size; i++) list.add(Optional.empty());
        return list;
    }

    private static String cacheKey(String text) {
        if (text == null) return "";
        String normalized = text.strip().toLowerCase(Locale.ROOT);
        if (normalized.isEmpty()) return "";
        try {
            byte[] hash = MessageDigest.getInstance("SHA-256")
                    .digest(normalized.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(hash);
        } catch (NoSuchAlgorithmException e) {
            return "h" + normalized.hashCode();
        }
    }

    private record CachedEmbedding(float[] vector, Instant createdAt) {
        boolean isFresh(long ttlSeconds) {
            return createdAt.plusSeconds(ttlSeconds).isAfter(Instant.now());
        }
    }

    private record EmbedRequest(
            String model,
            List<String> input,
            boolean truncate,
            Map<String, Object> options) {
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    private record EmbedResponse(
            String model,
            @JsonProperty("embeddings") List<List<Double>> embeddings) {
    }

    private record ChatMessage(String role, String content) {
    }

    private record ChatRequest(
            String model,
            List<ChatMessage> messages,
            boolean stream,
            Map<String, Object> options) {
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    private record ChatResponse(ChatMessage message) {
    }
}
