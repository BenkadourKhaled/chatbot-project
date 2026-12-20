package dz.benkadourkhaled.security.service.impl;

import dz.benkadourkhaled.security.entities.QaPair;
import dz.benkadourkhaled.security.payload.request.QaPairRequest;
import dz.benkadourkhaled.security.payload.request.QaQuery;
import dz.benkadourkhaled.security.payload.response.PageResponse;
import dz.benkadourkhaled.security.payload.response.QaStats;
import dz.benkadourkhaled.security.payload.response.QaSummary;
import dz.benkadourkhaled.security.repository.QaPairRepository;
import dz.benkadourkhaled.security.service.NotificationService;
import dz.benkadourkhaled.security.service.QaService;
import jakarta.persistence.criteria.Expression;
import jakarta.persistence.criteria.Predicate;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.Instant;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.UUID;

@Service
@Transactional
@RequiredArgsConstructor
public class QaServiceImpl implements QaService {

    private static final int MAX_PAGE_SIZE = 200;

    private static final String STATUS_PUBLISHED = "published";

    private final QaPairRepository qaPairRepository;
    private final NotificationService notificationService;

    @Override
    @Transactional(readOnly = true)
    public List<QaPair> list(String status) {
        if (status != null && !status.isBlank()) {
            return qaPairRepository.findByStatusOrderByUpdatedAtDesc(status);
        }
        return qaPairRepository.findAllByOrderByUpdatedAtDesc();
    }

    @Override
    @Transactional(readOnly = true)
    public PageResponse<?> search(QaQuery query, int page, int size) {
        int safePage = Math.max(page, 0);
        int safeSize = Math.min(Math.max(size, 1), MAX_PAGE_SIZE);
        Sort.Direction direction = "asc".equalsIgnoreCase(query.dir()) ? Sort.Direction.ASC : Sort.Direction.DESC;
        Page<QaPair> rows = qaPairRepository.findAll(specOf(query),
                PageRequest.of(safePage, safeSize, Sort.by(direction, sortProperty(query))));
        if (query.full()) {
            return PageResponse.of(rows.getContent(), rows.getTotalElements(), safePage, safeSize);
        }
        List<QaSummary> items = rows.getContent().stream().map(QaServiceImpl::toSummary).toList();
        return PageResponse.of(items, rows.getTotalElements(), safePage, safeSize);
    }

    private record CachedStats(QaStats value, Instant cachedAt) {
    }

    private static final long STATS_TTL_MS = 30_000;
    private volatile CachedStats cachedStats;

    @Override
    @Transactional(readOnly = true)
    public QaStats stats() {
        CachedStats cached = cachedStats;
        if (cached != null && Instant.now().minusMillis(STATS_TTL_MS).isBefore(cached.cachedAt())) {
            return cached.value();
        }
        List<QaStats.CategoryCount> byCategory = qaPairRepository.aggregatePublishedByCategory()
                .stream()
                .map(row -> new QaStats.CategoryCount(row.getCategory(), value(row.getCnt())))
                .toList();
        long total = byCategory.stream().mapToLong(QaStats.CategoryCount::count).sum();
        QaStats stats = new QaStats(total, qaPairRepository.findLastUpdatedAt(STATUS_PUBLISHED), byCategory);
        cachedStats = new CachedStats(stats, Instant.now());
        return stats;
    }

    private static String sortProperty(QaQuery query) {
        return QaQuery.SORT_ALPHA.equalsIgnoreCase(query.sort()) ? "refQuestionFr" : "updatedAt";
    }

    @Override
    @Transactional(readOnly = true)
    public QaPair get(UUID id) {
        return qaPairRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Q/R not found"));
    }

    @Override
    public QaPair create(QaPairRequest request) {
        QaPair qa = QaPair.builder()
                .refQuestionFr(request.getRefQuestionFr())
                .refQuestionAr(request.getRefQuestionAr())
                .variants(request.getVariants() == null ? new String[0] : request.getVariants())
                .officialAnswer(request.getOfficialAnswer())
                .officialAnswerAr(request.getOfficialAnswerAr())
                .legalReference(request.getLegalReference())
                .teleserviceLink(request.getTeleserviceLink())
                .category(request.getCategory())
                .status(isBlank(request.getStatus()) ? "draft" : request.getStatus())
                .sourceQuestionIds(request.getSourceQuestionIds() == null ? new UUID[0] : request.getSourceQuestionIds())
                .build();
        QaPair saved = qaPairRepository.save(qa);
        if (isPublished(saved.getStatus())) {
            cachedStats = null;
        }
        publishNotificationIfPublished(saved);
        return saved;
    }

    @Override
    public QaPair update(UUID id, QaPairRequest request) {
        QaPair qa = qaPairRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Q/R not found"));
        boolean wasPublished = isPublished(qa.getStatus());
        if (request.getRefQuestionFr() != null) qa.setRefQuestionFr(request.getRefQuestionFr());
        if (request.getRefQuestionAr() != null) qa.setRefQuestionAr(request.getRefQuestionAr());
        if (request.getVariants() != null) qa.setVariants(request.getVariants());
        if (request.getOfficialAnswer() != null) qa.setOfficialAnswer(request.getOfficialAnswer());
        if (request.getOfficialAnswerAr() != null) qa.setOfficialAnswerAr(request.getOfficialAnswerAr());
        if (request.getLegalReference() != null) qa.setLegalReference(request.getLegalReference());
        if (request.getTeleserviceLink() != null) qa.setTeleserviceLink(request.getTeleserviceLink());
        if (request.getCategory() != null) qa.setCategory(request.getCategory());
        if (request.getStatus() != null) qa.setStatus(request.getStatus());
        if (request.getSourceQuestionIds() != null) qa.setSourceQuestionIds(request.getSourceQuestionIds());
        QaPair saved = qaPairRepository.save(qa);
        if (!wasPublished) {
            publishNotificationIfPublished(saved);
        }
        if (wasPublished || isPublished(saved.getStatus())) {
            cachedStats = null;
        }
        return saved;
    }

    private void publishNotificationIfPublished(QaPair qa) {
        if (isPublished(qa.getStatus())) {
            notificationService.qaPublished(qa);
        }
    }

    private static boolean isPublished(String status) {
        return STATUS_PUBLISHED.equalsIgnoreCase(status);
    }

    private static Specification<QaPair> specOf(QaQuery query) {
        return (root, criteriaQuery, cb) -> {
            List<Predicate> predicates = new ArrayList<>();

            if (hasText(query.q())) {
                String like = "%" + query.q().trim().toLowerCase() + "%";
                Expression<String> variants = cb.function(
                        "array_to_string", String.class, root.get("variants"), cb.literal(" "));
                predicates.add(cb.or(
                        cb.like(cb.lower(root.<String>get("refQuestionFr")), like),
                        cb.like(cb.lower(root.<String>get("refQuestionAr")), like),
                        cb.like(cb.lower(variants), like)));
            }
            if (hasText(query.status())) {
                predicates.add(cb.equal(root.get("status"), query.status()));
            }
            if (hasText(query.category())) {
                List<String> ids = Arrays.stream(query.category().split(","))
                        .map(String::trim)
                        .filter(QaServiceImpl::hasText)
                        .toList();
                if (ids.size() == 1) {
                    predicates.add(cb.equal(root.get("category"), ids.get(0)));
                } else if (!ids.isEmpty()) {
                    predicates.add(root.get("category").in(ids));
                }
            }
            if (QaQuery.LANG_AR.equalsIgnoreCase(query.lang())) {
                predicates.add(cb.isNotNull(root.<String>get("refQuestionAr")));
                predicates.add(cb.notEqual(cb.trim(cb.coalesce(root.<String>get("refQuestionAr"), "")), ""));
            }
            Instant publishedFrom = QaQuery.startOfDay(query.publishedFrom());
            if (publishedFrom != null) {
                predicates.add(cb.greaterThanOrEqualTo(root.<Instant>get("createdAt"), publishedFrom));
            }

            return predicates.isEmpty() ? cb.conjunction() : cb.and(predicates.toArray(new Predicate[0]));
        };
    }

    private static QaSummary toSummary(QaPair qa) {
        return new QaSummary(qa.getId(), qa.getRefQuestionFr(), qa.getRefQuestionAr(), qa.getVariants(),
                qa.getCategory(), qa.getStatus(), qa.getCreatedAt(), qa.getUpdatedAt());
    }

    private static long value(Long count) {
        return count == null ? 0L : count;
    }

    private static boolean hasText(String value) {
        return value != null && !value.isBlank();
    }

    private static boolean isBlank(String value) {
        return value == null || value.isBlank();
    }
}
