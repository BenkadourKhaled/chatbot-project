package dz.benkadourkhaled.security.payload.response;

import com.fasterxml.jackson.annotation.JsonProperty;

import java.time.Instant;
import java.util.UUID;

public record NotificationResponse(
        UUID id,
        String type,
        @JsonProperty("ref_type") String refType,
        @JsonProperty("ref_id") UUID refId,
        String label,
        String status,
        String issue,
        @JsonProperty("created_at") Instant createdAt,
        boolean read) {
}
