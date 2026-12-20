package dz.benkadourkhaled.security.entities;

import com.fasterxml.jackson.annotation.JsonProperty;
import jakarta.persistence.*;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(
        name = "qa_reports",
        indexes = {
                @Index(name = "idx_qa_reports_qa_id", columnList = "qa_id"),
                @Index(name = "idx_qa_reports_created_at", columnList = "created_at")
        }
)
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class QaReport {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @JsonProperty("qa_id")
    @Column(name = "qa_id")
    private UUID qaId;

    @Column(nullable = false, columnDefinition = "text")
    private String reason;

    @Column(columnDefinition = "text")
    private String comment;

    @JsonProperty("reporter_ref")
    @Column(name = "reporter_ref", columnDefinition = "text")
    private String reporterRef;

    @Builder.Default
    @Column(nullable = false, columnDefinition = "text")
    private String status = "open";

    @JsonProperty("created_at")
    @Column(name = "created_at")
    private Instant createdAt;

    @PrePersist
    void prePersist() {
        if (createdAt == null) createdAt = Instant.now();
    }
}
