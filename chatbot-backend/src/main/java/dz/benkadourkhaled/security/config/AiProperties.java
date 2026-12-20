package dz.benkadourkhaled.security.config;

import lombok.Data;
import org.springframework.boot.context.properties.ConfigurationProperties;

@Data
@ConfigurationProperties(prefix = "application.ai")
public class AiProperties {

    private String baseUrl = "http://localhost:11434";

    private String embeddingModel = "bge-m3";

    private int embeddingDimensions = 1024;

    private String chatModel = "llama3.2:1b";

    private boolean chatEnabled = false;

    private int connectTimeoutMs = 2_000;
    private int embeddingReadTimeoutMs = 60_000;
    private int chatReadTimeoutMs = 30_000;

    private int queryCacheSize = 500;
    private long queryCacheTtlSeconds = 600;

    private double qaMinScore = 0.45;

    private double qaMinCoverage = 0.50;

    private double vectorMinSimilarity = 0.40;

    private double chunkMinCoverage = 0.34;

    private double chunkSemanticFallback = 0.55;

    private int maxContextChunks = 8;
}
