package dz.benkadourkhaled.security.entities;

import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Index;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(
        name = "kb_documents",
        indexes = {
                @Index(name = "idx_kb_documents_created_at", columnList = "created_at")
        }
)
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class KbDocument {

    public static final String STATUS_PROCESSING = "PROCESSING";
    public static final String STATUS_READY = "READY";
    public static final String STATUS_EMPTY_TEXT = "EMPTY_TEXT";
    public static final String STATUS_PARTIAL = "PARTIAL";
    public static final String STATUS_FAILED = "FAILED";

    public static final String INGESTION_PENDING = "PENDING";
    public static final String INGESTION_EXTRACTING = "EXTRACTING";
    public static final String INGESTION_OCR = "OCR";
    public static final String INGESTION_CHUNKING = "CHUNKING";
    public static final String INGESTION_EMBEDDING = "EMBEDDING";
    public static final String INGESTION_DONE = "DONE";
    public static final String INGESTION_FAILED = "FAILED";

    public static final String VISIBILITY_INTERNAL = "INTERNAL";
    public static final String VISIBILITY_PUBLIC = "PUBLIC";

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "file_name", nullable = false, columnDefinition = "text")
    private String fileName;

    @Column(nullable = false, length = 64)
    private String sha256;

    @Column(name = "mime_type", nullable = false, length = 100)
    private String mimeType;

    @Column(name = "size_bytes", nullable = false)
    private Long sizeBytes;

    @Column(nullable = false)
    private Integer pages;

    @Column(name = "text_chars", nullable = false)
    private Integer textChars;

    @Column(nullable = false, length = 20)
    private String status;

    @Builder.Default
    @Column(name = "ingestion_status", nullable = false, length = 20)
    private String ingestionStatus = INGESTION_PENDING;

    @Builder.Default
    @Column(nullable = false)
    private boolean approved = false;

    @Builder.Default
    @Column(nullable = false, length = 20)
    private String visibility = VISIBILITY_INTERNAL;

    @Builder.Default
    @Column(name = "ocr_used", nullable = false)
    private boolean ocrUsed = false;

    @Builder.Default
    @Column(name = "ocr_pages", nullable = false)
    private Integer ocrPages = 0;

    @Builder.Default
    @Column(name = "chunk_count", nullable = false)
    private Integer chunkCount = 0;

    @Column(name = "error_message", columnDefinition = "text")
    private String errorMessage;

    @Column(name = "indexed_at")
    private Instant indexedAt;

    @JsonIgnore
    @Column(name = "uploaded_by")
    private Long uploadedBy;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    @PrePersist
    void prePersist() {
        if (createdAt == null) createdAt = Instant.now();
    }
}
