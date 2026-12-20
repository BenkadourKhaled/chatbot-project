package dz.benkadourkhaled.security.payload.response;

import com.fasterxml.jackson.annotation.JsonProperty;

import java.util.List;

public record QuestionStats(
        @JsonProperty("total_questions") long totalQuestions,
        @JsonProperty("total_volume") long totalVolume,
        @JsonProperty("new_questions") long newQuestions,
        @JsonProperty("published_qa") long publishedQa,
        @JsonProperty("published_last_30_days") long publishedLast30Days,
        @JsonProperty("by_status") List<StatusCount> byStatus,
        @JsonProperty("by_category") List<CategoryCoverage> byCategory,
        @JsonProperty("by_wilaya") List<LabelVolume> byWilaya,
        @JsonProperty("by_agency") List<LabelVolume> byAgency,
        List<DailyCount> daily,
        @JsonProperty("top_questions") List<QuestionSummary> topQuestions,
        List<QuestionSummary> uncovered,
        @JsonProperty("recent_published") List<QaSummary> recentPublished) {

    public record StatusCount(String status, long count, long volume) {
    }

    public record CategoryCoverage(String category, long questions, long volume, long published) {
    }

    public record LabelVolume(String label, long volume) {
    }

    public record DailyCount(String day, long count) {
    }
}
