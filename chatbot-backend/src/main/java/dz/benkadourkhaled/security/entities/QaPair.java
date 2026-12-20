package dz.benkadourkhaled.security.entities;

import com.fasterxml.jackson.annotation.JsonProperty;
import jakarta.persistence.*;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(
        name = "qa_pairs",
        indexes = {
                @Index(name = "idx_qa_pairs_status_updated", columnList = "status, updated_at"),
                @Index(name = "idx_qa_pairs_updated_at", columnList = "updated_at")
        }
)
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class QaPair {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @JsonProperty("ref_question_fr")
    @Column(name = "ref_question_fr", nullable = false, columnDefinition = "text")
    private String refQuestionFr;

    @JsonProperty("ref_question_ar")
    @Column(name = "ref_question_ar", columnDefinition = "text")
    private String refQuestionAr;

    @JdbcTypeCode(SqlTypes.ARRAY)
    @Column(columnDefinition = "text[]")
    @Builder.Default
    private String[] variants = new String[0];

    @JsonProperty("official_answer")
    @Column(name = "official_answer", columnDefinition = "text")
    private String officialAnswer;

    @JsonProperty("official_answer_ar")
    @Column(name = "official_answer_ar", columnDefinition = "text")
    private String officialAnswerAr;

    @JsonProperty("legal_reference")
    @Column(name = "legal_reference", columnDefinition = "text")
    private String legalReference;

    @JsonProperty("teleservice_link")
    @Column(name = "teleservice_link", columnDefinition = "text")
    private String teleserviceLink;

    @Column(columnDefinition = "text")
    private String category;

    @Builder.Default
    @Column(nullable = false, columnDefinition = "text")
    private String status = "draft";

    @JsonProperty("source_question_ids")
    @JdbcTypeCode(SqlTypes.ARRAY)
    @Column(name = "source_question_ids", columnDefinition = "uuid[]")
    @Builder.Default
    private UUID[] sourceQuestionIds = new UUID[0];

    @JsonProperty("created_at")
    @Column(name = "created_at")
    private Instant createdAt;

    @JsonProperty("updated_at")
    @Column(name = "updated_at")
    private Instant updatedAt;

    @PrePersist
    void prePersist() {
        Instant now = Instant.now();
        if (createdAt == null) createdAt = now;
        if (updatedAt == null) updatedAt = now;
    }

    @PreUpdate
    void preUpdate() {
        updatedAt = Instant.now();
    }
}
