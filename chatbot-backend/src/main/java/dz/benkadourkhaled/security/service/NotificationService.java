package dz.benkadourkhaled.security.service;

import dz.benkadourkhaled.security.entities.QaPair;
import dz.benkadourkhaled.security.entities.Question;
import dz.benkadourkhaled.security.payload.response.NotificationFeed;

import java.util.UUID;

public interface NotificationService {

    NotificationFeed feed(Long userId, int limit);

    void markRead(Long userId, UUID id);

    int markAllRead(Long userId);

    void questionCreated(Question question);

    void questionStatusChanged(Question question, String previousStatus, String newStatus);

    void questionNeedsReview(Question question);

    void qaPublished(QaPair qa);
}
