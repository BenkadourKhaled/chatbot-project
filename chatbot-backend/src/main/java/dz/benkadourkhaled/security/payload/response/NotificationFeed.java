package dz.benkadourkhaled.security.payload.response;

import java.util.List;

public record NotificationFeed(List<NotificationResponse> items, long unread) {
}
