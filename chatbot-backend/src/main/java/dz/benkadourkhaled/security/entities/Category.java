package dz.benkadourkhaled.security.entities;

import jakarta.persistence.*;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.Instant;

@Entity
@Table(
        name = "_category",
        uniqueConstraints = @UniqueConstraint(name = "uq_category_code", columnNames = "code"),
        indexes = @Index(name = "idx_category_active", columnList = "active")
)
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class Category {

    @Id
    @GeneratedValue
    private Long id;

    @Column(nullable = false, length = 80)
    private String code;

    @Column(nullable = false, length = 120)
    private String labelFr;

    @Column(nullable = false, length = 120)
    private String labelAr;

    @Column(nullable = false, length = 20)
    private String color;

    @Column(nullable = false, length = 40)
    private String icon;

    @Builder.Default
    @Column(nullable = false, columnDefinition = "boolean not null default true")
    private boolean active = true;

    @Builder.Default
    @Column(nullable = false)
    private int sortOrder = 0;

    @Column(name = "created_at")
    private Instant createdAt;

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
