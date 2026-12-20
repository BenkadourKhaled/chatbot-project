package dz.benkadourkhaled.security.payload.response;

import com.fasterxml.jackson.annotation.JsonProperty;

import java.util.UUID;

public record QaCoverage(
        @JsonProperty("question_id") UUID questionId,
        @JsonProperty("qa_id") UUID qaId) {
}
