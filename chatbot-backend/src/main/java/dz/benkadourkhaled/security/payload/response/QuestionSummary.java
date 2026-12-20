package dz.benkadourkhaled.security.payload.response;

import com.fasterxml.jackson.annotation.JsonProperty;

import java.time.Instant;
import java.util.UUID;

public record QuestionSummary(
        UUID id,
        String label,
        String category,
        Integer volume,
        String status,
        @JsonProperty("has_arabic") boolean hasArabic,
        @JsonProperty("created_at") Instant createdAt,
        @JsonProperty("updated_at") Instant updatedAt) {
}
