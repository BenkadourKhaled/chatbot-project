package dz.benkadourkhaled.security.payload.response;

import com.fasterxml.jackson.annotation.JsonProperty;

import java.time.Instant;
import java.util.List;

public record QaStats(
        @JsonProperty("total_published") long totalPublished,
        @JsonProperty("last_updated_at") Instant lastUpdatedAt,
        @JsonProperty("by_category") List<CategoryCount> byCategory) {

    public record CategoryCount(String category, long count) {
    }
}
