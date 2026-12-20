package dz.benkadourkhaled.security.payload.response;

import com.fasterxml.jackson.annotation.JsonProperty;

import java.time.Instant;
import java.util.UUID;

public record QaSummary(
        UUID id,
        @JsonProperty("ref_question_fr") String refQuestionFr,
        @JsonProperty("ref_question_ar") String refQuestionAr,
        String[] variants,
        String category,
        String status,
        @JsonProperty("created_at") Instant createdAt,
        @JsonProperty("updated_at") Instant updatedAt) {
}
