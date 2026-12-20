package dz.benkadourkhaled.security.payload.request;

import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;

public record QaQuery(String q, String status, String category, String dir, boolean full,
                      String lang, String publishedFrom, String sort) {

    public static final String SORT_RECENT = "recent";
    public static final String SORT_ALPHA = "alpha";
    public static final String LANG_AR = "ar";

    public static Instant startOfDay(String value) {
        if (value == null || value.isBlank()) {
            return null;
        }
        String trimmed = value.trim();
        if (trimmed.length() == 10) {
            return LocalDate.parse(trimmed).atStartOfDay(ZoneOffset.UTC).toInstant();
        }
        return Instant.parse(trimmed);
    }
}
