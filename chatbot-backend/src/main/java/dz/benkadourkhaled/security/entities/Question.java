package dz.benkadourkhaled.security.entities;

import com.fasterxml.jackson.annotation.JsonIgnore;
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
        name = "questions",
        indexes = {
                @Index(name = "idx_questions_volume", columnList = "volume"),
                @Index(name = "idx_questions_created_at", columnList = "created_at"),
                @Index(name = "idx_questions_status", columnList = "status")
        }
)
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class Question {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(nullable = false, columnDefinition = "text")
    private String label;

    @Column(columnDefinition = "text")
    private String category;

    @JsonProperty("formulation_fr")
    @Column(name = "formulation_fr", columnDefinition = "text")
    private String formulationFr;

    @JsonProperty("formulation_ar")
    @Column(name = "formulation_ar", columnDefinition = "text")
    private String formulationAr;

    @JsonProperty("formulation_darija")
    @Column(name = "formulation_darija", columnDefinition = "text")
    private String formulationDarija;

    @JsonProperty("guichet_response")
    @Column(name = "guichet_response", columnDefinition = "text")
    private String guichetResponse;

    @Builder.Default
    @Column(nullable = false)
    private Integer volume = 1;

    @Builder.Default
    @Column(nullable = false, columnDefinition = "text")
    private String status = "NEW";

    @JsonProperty("agent_name")
    @Column(name = "agent_name", columnDefinition = "text")
    private String agentName;

    @Column(columnDefinition = "text")
    private String wilaya;

    @Column(columnDefinition = "text")
    private String agency;

    @JsonIgnore
    @Column(name = "user_id")
    private Long userId;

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
