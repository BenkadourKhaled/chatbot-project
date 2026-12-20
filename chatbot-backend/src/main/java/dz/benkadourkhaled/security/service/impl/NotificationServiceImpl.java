package dz.benkadourkhaled.security.service.impl;

import dz.benkadourkhaled.security.config.SecurityUtils;
import dz.benkadourkhaled.security.entities.Notification;
import dz.benkadourkhaled.security.entities.QaPair;
import dz.benkadourkhaled.security.entities.Question;
import dz.benkadourkhaled.security.payload.response.NotificationFeed;
import dz.benkadourkhaled.security.payload.response.NotificationResponse;
import dz.benkadourkhaled.security.repository.NotificationRepository;
import dz.benkadourkhaled.security.repository.QuestionRepository;
import dz.benkadourkhaled.security.repository.UserRepository;
import dz.benkadourkhaled.security.service.NotificationService;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Duration;
import java.time.Instant;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;

@Service
@Transactional
@RequiredArgsConstructor
public class NotificationServiceImpl implements NotificationService {

    public static final String STATUS_CHANGED = "STATUS_CHANGED";
    public static final String QA_PUBLISHED = "QA_PUBLISHED";
    public static final String NEW_QUESTION = "NEW_QUESTION";
    public static final String DATA_QUALITY = "DATA_QUALITY";

    private static final String ISSUE_NO_CATEGORY = "no-category";
    private static final String ISSUE_NO_ARABIC = "no-arabic";
    private static final String ISSUE_TO_REVIEW = "to-review";

    private static final String QA_STATUS_PUBLISHED = "published";
    private static final String QUESTION_STATUS_PUBLISHED = "PUBLISHED";

    private static final Set<String> STAFF_ROLES = new LinkedHashSet<>(List.of("SUPERVISOR", "ADMIN"));

    private static final int DEFAULT_LIMIT = 30;
    private static final int MAX_LIMIT = 100;

    private static final int MAX_LABEL_LENGTH = 300;

    private static final Duration RETENTION = Duration.ofDays(90);
    private static final Duration PRUNE_EVERY = Duration.ofHours(6);

    private static final Duration BURST_WINDOW = Duration.ofSeconds(20);
    private static final int BURST_GUARD_MAX_KEYS = 1024;

    private final NotificationRepository notificationRepository;
    private final QuestionRepository questionRepository;
    private final UserRepository userRepository;

    private final Map<String, Long> burstGuard = new ConcurrentHashMap<>();
    private volatile Instant lastPrune = Instant.EPOCH;

    @Override
    @Transactional(readOnly = true)
    public NotificationFeed feed(Long userId, int limit) {
        int safeLimit = Math.min(Math.max(limit, 1), MAX_LIMIT);
        List<NotificationResponse> items = notificationRepository
                .findByUserIdOrderByCreatedAtDesc(userId, PageRequest.of(0, safeLimit))
                .stream()
                .map(NotificationServiceImpl::toResponse)
                .toList();
        return new NotificationFeed(items, notificationRepository.countByUserIdAndReadAtIsNull(userId));
    }

    @Override
    public void markRead(Long userId, UUID id) {
        if (userId == null || id == null) {
            return;
        }
        notificationRepository.markRead(id, userId, Instant.now());
    }

    @Override
    public int markAllRead(Long userId) {
        if (userId == null) {
            return 0;
        }
        return notificationRepository.markAllRead(userId, Instant.now());
    }

    @Override
    public void questionCreated(Question question) {
        if (question == null) {
            return;
        }
        pruneIfDue();
        String issue = qualityIssueOf(question);
        for (Long recipient : staffIds()) {
            publish(recipient, NEW_QUESTION, "question", question.getId(), question.getLabel(),
                    question.getStatus(), null);
            if (issue != null) {
                publish(recipient, DATA_QUALITY, "question", question.getId(), question.getLabel(),
                        question.getStatus(), issue);
            }
        }
    }

    @Override
    public void questionStatusChanged(Question question, String previousStatus, String newStatus) {
        if (question == null || question.getUserId() == null || newStatus == null
                || newStatus.equals(previousStatus)) {
            return;
        }
        if (QUESTION_STATUS_PUBLISHED.equals(newStatus)) {
            return;
        }
        pruneIfDue();
        publish(question.getUserId(), STATUS_CHANGED, "question", question.getId(), question.getLabel(),
                newStatus, null);
    }

    @Override
    public void questionNeedsReview(Question question) {
        if (question == null) {
            return;
        }
        pruneIfDue();
        for (Long recipient : staffIds()) {
            publish(recipient, DATA_QUALITY, "question", question.getId(), question.getLabel(),
                    question.getStatus(), ISSUE_TO_REVIEW);
        }
    }

    @Override
    public void qaPublished(QaPair qa) {
        if (qa == null || qa.getSourceQuestionIds() == null || qa.getSourceQuestionIds().length == 0) {
            return;
        }
        pruneIfDue();
        List<Long> owners = questionRepository.findUserIdsByIdIn(List.of(qa.getSourceQuestionIds()));
        for (Long owner : owners) {
            publish(owner, QA_PUBLISHED, "qa", qa.getId(), qa.getRefQuestionFr(), qa.getStatus(), null);
        }
    }

    private void publish(Long userId, String type, String refType, UUID refId, String label,
                         String status, String issue) {
        if (userId == null || bursted(userId, type, refId, issue)) {
            return;
        }

        Optional<Notification> existing = switch (type) {
            case NEW_QUESTION -> notificationRepository.findFirstByUserIdAndTypeAndReadAtIsNull(userId, type);
            case DATA_QUALITY -> notificationRepository
                    .findFirstByUserIdAndTypeAndIssueAndReadAtIsNull(userId, type, issue);
            default -> notificationRepository
                    .findFirstByUserIdAndTypeAndRefIdAndReadAtIsNull(userId, type, refId);
        };

        Notification notification = existing.orElseGet(() -> Notification.builder()
                .userId(userId)
                .type(type)
                .build());
        notification.setRefType(refType);
        notification.setRefId(refId);
        notification.setLabel(truncate(label));
        notification.setStatus(status);
        notification.setIssue(issue);
        notification.setCreatedAt(Instant.now());
        notificationRepository.save(notification);
    }

    private boolean bursted(Long userId, String type, UUID refId, String issue) {
        String key = switch (type) {
            case NEW_QUESTION -> userId + "|" + type;
            case DATA_QUALITY -> userId + "|" + type + "|" + issue;
            default -> userId + "|" + type + "|" + refId;
        };
        long now = System.currentTimeMillis();
        Long previous = burstGuard.put(key, now);
        if (burstGuard.size() > BURST_GUARD_MAX_KEYS) {
            burstGuard.clear();
        }
        return previous != null && now - previous < BURST_WINDOW.toMillis();
    }

    private List<Long> staffIds() {
        Long actor = SecurityUtils.currentUserId();
        return userRepository.findIdsByRoleNameIn(STAFF_ROLES).stream()
                .filter(id -> !id.equals(actor))
                .toList();
    }

    private void pruneIfDue() {
        Instant now = Instant.now();
        if (lastPrune.plus(PRUNE_EVERY).isAfter(now)) {
            return;
        }
        lastPrune = now;
        notificationRepository.deleteOlderThan(now.minus(RETENTION));
    }

    private static String qualityIssueOf(Question question) {
        if (!hasText(question.getCategory())) {
            return ISSUE_NO_CATEGORY;
        }
        if (!hasText(question.getFormulationAr()) && !hasText(question.getFormulationDarija())) {
            return ISSUE_NO_ARABIC;
        }
        return null;
    }

    private static NotificationResponse toResponse(Notification notification) {
        return new NotificationResponse(
                notification.getId(),
                notification.getType(),
                notification.getRefType(),
                notification.getRefId(),
                notification.getLabel(),
                notification.getStatus(),
                notification.getIssue(),
                notification.getCreatedAt(),
                notification.getReadAt() != null);
    }

    private static String truncate(String value) {
        if (value == null || value.length() <= MAX_LABEL_LENGTH) {
            return value;
        }
        return value.substring(0, MAX_LABEL_LENGTH);
    }

    private static boolean hasText(String value) {
        return value != null && !value.isBlank();
    }
}
