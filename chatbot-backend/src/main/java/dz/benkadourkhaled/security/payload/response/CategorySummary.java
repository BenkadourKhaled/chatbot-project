package dz.benkadourkhaled.security.payload.response;

import dz.benkadourkhaled.security.entities.Category;

import java.time.Instant;

public record CategorySummary(
        Long id,
        String code,
        String labelFr,
        String labelAr,
        String color,
        String icon,
        boolean active,
        int sortOrder,
        Instant createdAt,
        Instant updatedAt) {

    public static CategorySummary from(Category c) {
        return new CategorySummary(
                c.getId(), c.getCode(), c.getLabelFr(), c.getLabelAr(),
                c.getColor(), c.getIcon(), c.isActive(), c.getSortOrder(),
                c.getCreatedAt(), c.getUpdatedAt());
    }
}
