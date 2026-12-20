package dz.benkadourkhaled.security.config;

import lombok.Data;
import org.springframework.boot.context.properties.ConfigurationProperties;

@Data
@ConfigurationProperties(prefix = "application.kb")
public class KbProperties {

    private String storageDir = "target/kb-documents";

    private String tessdataDir = "tessdata";

    private boolean ocrEnabled = true;

    private int ocrMinTextChars = 50;

    private int ocrDpi = 250;

    private String ocrLanguages = "fra+ara";

    private int ocrMaxPages = 300;

    private int chunkSize = 700;
    private int chunkOverlap = 120;
    private int maxChunksPerDocument = 2_000;

    private boolean embeddingEnabled = true;
    private int embeddingBatchSize = 8;
}
