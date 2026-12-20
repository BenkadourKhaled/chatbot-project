package dz.benkadourkhaled.security.service.impl;

import dz.benkadourkhaled.security.entities.QaPair;
import dz.benkadourkhaled.security.entities.Question;
import dz.benkadourkhaled.security.payload.request.QuestionCreateRequest;
import dz.benkadourkhaled.security.payload.request.QuestionPatchRequest;
import dz.benkadourkhaled.security.payload.request.QuestionQuery;
import dz.benkadourkhaled.security.payload.response.PageResponse;
import dz.benkadourkhaled.security.payload.response.QaCoverage;
import dz.benkadourkhaled.security.payload.response.QaSummary;
import dz.benkadourkhaled.security.payload.response.QuestionStats;
import dz.benkadourkhaled.security.payload.response.QuestionStats.CategoryCoverage;
import dz.benkadourkhaled.security.payload.response.QuestionStats.DailyCount;
import dz.benkadourkhaled.security.payload.response.QuestionStats.LabelVolume;
import dz.benkadourkhaled.security.payload.response.QuestionStats.StatusCount;
import dz.benkadourkhaled.security.payload.response.QuestionSummary;
import dz.benkadourkhaled.security.repository.QaPairRepository;
import dz.benkadourkhaled.security.repository.QuestionRepository;
import dz.benkadourkhaled.security.service.NotificationService;
import dz.benkadourkhaled.security.service.QuestionService;
import dz.benkadourkhaled.security.config.SecurityUtils;
import jakarta.persistence.criteria.Expression;
import jakarta.persistence.criteria.Predicate;
import jakarta.persistence.criteria.Root;
import jakarta.persistence.criteria.Subquery;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Collection;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@Service
@Transactional
@RequiredArgsConstructor
public class QuestionServiceImpl implements QuestionService {

    private static final int MAX_PAGE_SIZE = 200;

    private static final int TO_REVIEW_VOLUME = 5;

    private static final int TREND_DAYS = 7;
    private static final int TOP_QUESTIONS = 8;
    private static final int UNCOVERED_QUESTIONS = 6;
    private static final int RECENT_PUBLISHED = 5;
    private static final int BREAKDOWN_ROWS = 6;

    private final QuestionRepository questionRepository;
    private final QaPairRepository qaPairRepository;
    private final NotificationService notificationService;

    @Override
    @Transactional(readOnly = true)
    public List<Question> list(String sort) {
        if ("created".equalsIgnoreCase(sort)) {
            return questionRepository.findAllByOrderByCreatedAtDesc();
        }
        return questionRepository.findAllByOrderByVolumeDesc();
    }

    @Override
    @Transactional(readOnly = true)
    public PageResponse<?> search(QuestionQuery query, int page, int size) {
        int safePage = Math.max(page, 0);
        int safeSize = Math.min(Math.max(size, 1), MAX_PAGE_SIZE);
        Pageable pageable = PageRequest.of(safePage, safeSize, sortOf(query.sort(), query.dir()));
        Page<Question> rows = questionRepository.findAll(specOf(query), pageable);
        if (query.full()) {
            return PageResponse.of(rows.getContent(), rows.getTotalElements(), safePage, safeSize);
        }
        List<QuestionSummary> items = rows.getContent().stream().map(QuestionServiceImpl::toSummary).toList();
        return PageResponse.of(items, rows.getTotalElements(), safePage, safeSize);
    }

    @Override
    @Transactional(readOnly = true)
    public QuestionStats stats() {
        long totalQuestions = questionRepository.count();
        long totalVolume = questionRepository.totalVolume();
        long newQuestions = questionRepository.countByStatus("NEW");
        long publishedQa = qaPairRepository.countByStatus("published");
        long publishedLast30Days = qaPairRepository.countByStatusSince("published", Instant.now().minus(30, ChronoUnit.DAYS));

        List<StatusCount> byStatus = questionRepository.aggregateByStatus().stream()
                .map(row -> new StatusCount(row.getStatus(), value(row.getCnt()), value(row.getVolume())))
                .toList();

        List<CategoryCoverage> byCategory = questionRepository.aggregateByCategory().stream()
                .map(row -> new CategoryCoverage(
                        row.getCategory(), value(row.getQuestions()), value(row.getVolume()), value(row.getPublished())))
                .toList();

        List<LabelVolume> byWilaya = questionRepository.aggregateByWilaya(BREAKDOWN_ROWS).stream()
                .map(row -> new LabelVolume(row.getLabel(), value(row.getVolume())))
                .toList();

        List<LabelVolume> byAgency = questionRepository.aggregateByAgency(BREAKDOWN_ROWS).stream()
                .map(row -> new LabelVolume(row.getLabel(), value(row.getVolume())))
                .toList();

        Page<Question> top = questionRepository.findAll(
                PageRequest.of(0, TOP_QUESTIONS, Sort.by(Sort.Direction.DESC, "volume")));
        List<QuestionSummary> topQuestions = top.getContent().stream().map(QuestionServiceImpl::toSummary).toList();

        Specification<Question> uncoveredSpec = (root, criteriaQuery, cb) -> root.get("status").in("NEW", "IN_REVIEW");
        Page<Question> uncoveredRows = questionRepository.findAll(
                uncoveredSpec, PageRequest.of(0, UNCOVERED_QUESTIONS, Sort.by(Sort.Direction.DESC, "volume")));
        List<QuestionSummary> uncovered = uncoveredRows.getContent().stream().map(QuestionServiceImpl::toSummary).toList();

        List<QaSummary> recentPublished = qaPairRepository
                .findByStatus("published", PageRequest.of(0, RECENT_PUBLISHED, Sort.by(Sort.Direction.DESC, "updatedAt")))
                .getContent().stream().map(QuestionServiceImpl::toQaSummary).toList();

        return new QuestionStats(totalQuestions, totalVolume, newQuestions, publishedQa, publishedLast30Days,
                byStatus, byCategory, byWilaya, byAgency, dailyCounts(), topQuestions, uncovered, recentPublished);
    }

    @Override
    @Transactional(readOnly = true)
    public Question get(UUID id) {
        return questionRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Question not found"));
    }

    @Override
    @Transactional(readOnly = true)
    public List<QaCoverage> coverage(Collection<UUID> questionIds) {
        if (questionIds.isEmpty()) {
            return List.of();
        }
        return qaPairRepository.findCoverage(questionIds).stream()
                .map(row -> new QaCoverage(row.getQuestionId(), row.getQaId()))
                .toList();
    }

    @Override
    public Question create(QuestionCreateRequest request) {
        Question question = Question.builder()
                .label(request.getLabel())
                .category(request.getCategory())
                .formulationFr(request.getFormulationFr())
                .formulationAr(request.getFormulationAr())
                .formulationDarija(request.getFormulationDarija())
                .guichetResponse(request.getGuichetResponse())
                .volume(request.getVolume() == null ? 1 : request.getVolume())
                .status(isBlank(request.getStatus()) ? "NEW" : request.getStatus())
                .agentName(request.getAgentName())
                .wilaya(request.getWilaya())
                .agency(request.getAgency())
                .userId(SecurityUtils.currentUserId())
                .build();
        Question saved = questionRepository.save(question);
        notificationService.questionCreated(saved);
        return saved;
    }

    @Override
    public Question patch(UUID id, QuestionPatchRequest request) {
        Question question = questionRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Question not found"));
        String previousStatus = question.getStatus();
        int previousVolume = question.getVolume() == null ? 0 : question.getVolume();

        if (request.getStatus() != null) {
            question.setStatus(request.getStatus());
        }
        if (request.getCategory() != null) {
            question.setCategory(request.getCategory());
        }
        if (request.getVolume() != null) {
            question.setVolume(request.getVolume());
        }
        Question saved = questionRepository.save(question);

        notificationService.questionStatusChanged(saved, previousStatus, saved.getStatus());
        int volume = saved.getVolume() == null ? 0 : saved.getVolume();
        if (volume >= TO_REVIEW_VOLUME && volume != previousVolume && "NEW".equals(saved.getStatus())) {
            notificationService.questionNeedsReview(saved);
        }
        return saved;
    }

    @Override
    public void delete(UUID id) {
        if (!questionRepository.existsById(id)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Question not found");
        }
        questionRepository.deleteById(id);
    }

    private static Specification<Question> specOf(QuestionQuery query) {
        return (root, criteriaQuery, cb) -> {
            List<Predicate> predicates = new ArrayList<>();

            if (hasText(query.q())) {
                String like = "%" + query.q().trim().toLowerCase() + "%";
                predicates.add(cb.or(
                        cb.like(cb.lower(root.get("label")), like),
                        cb.like(cb.lower(root.<String>get("formulationAr")), like),
                        cb.like(cb.lower(root.<String>get("formulationDarija")), like)));
            }
            if (hasText(query.status())) {
                predicates.add(cb.equal(root.get("status"), query.status()));
            }
            if (hasText(query.category())) {
                predicates.add(cb.equal(root.get("category"), query.category()));
            }

            Instant from = startOfDay(query.createdFrom());
            if (from != null) {
                predicates.add(cb.greaterThanOrEqualTo(root.<Instant>get("createdAt"), from));
            }
            Instant to = endOfDay(query.createdTo());
            if (to != null) {
                predicates.add(cb.lessThan(root.<Instant>get("createdAt"), to));
            }

            if (query.mine()) {
                predicates.add(cb.equal(root.get("userId"), SecurityUtils.currentUserId()));
            }
            if (query.volumeFrom() != null) {
                predicates.add(cb.greaterThanOrEqualTo(root.<Integer>get("volume"), query.volumeFrom()));
            }

            applyIssue(query.issue(), root, criteriaQuery, cb, predicates);

            return predicates.isEmpty() ? cb.conjunction() : cb.and(predicates.toArray(new Predicate[0]));
        };
    }

    private static void applyIssue(String issue, Root<Question> root, jakarta.persistence.criteria.CriteriaQuery<?> criteriaQuery,
                                   jakarta.persistence.criteria.CriteriaBuilder cb, List<Predicate> predicates) {
        if (!hasText(issue)) {
            return;
        }
        switch (issue) {
            case "no-category" -> predicates.add(cb.or(
                    cb.isNull(root.get("category")),
                    cb.equal(root.get("category"), "")));
            case "no-arabic" -> {
                predicates.add(cb.or(
                        cb.isNull(root.get("formulationAr")),
                        cb.equal(root.get("formulationAr"), "")));
                predicates.add(cb.or(
                        cb.isNull(root.get("formulationDarija")),
                        cb.equal(root.get("formulationDarija"), "")));
            }
            case "to-review" -> {
                predicates.add(cb.equal(root.get("status"), "NEW"));
                predicates.add(cb.greaterThanOrEqualTo(root.<Integer>get("volume"), 5));
            }
            case "duplicates" -> {
                Subquery<String> duplicated = criteriaQuery.subquery(String.class);
                Root<Question> other = duplicated.from(Question.class);
                Expression<String> otherLabel = cb.lower(other.get("label"));
                duplicated.select(otherLabel).groupBy(otherLabel).having(cb.greaterThan(cb.count(other), 1L));
                predicates.add(cb.lower(root.get("label")).in(duplicated));
            }
            default -> {
            }
        }
    }

    private static Sort sortOf(String sort, String dir) {
        String property;
        if ("created".equalsIgnoreCase(sort)) {
            property = "createdAt";
        } else if ("label".equalsIgnoreCase(sort)) {
            property = "label";
        } else {
            property = "volume";
        }
        Sort.Direction direction = "asc".equalsIgnoreCase(dir) ? Sort.Direction.ASC : Sort.Direction.DESC;
        return Sort.by(direction, property);
    }

    private List<DailyCount> dailyCounts() {
        LocalDate firstDay = LocalDate.now(ZoneOffset.UTC).minusDays(TREND_DAYS - 1L);
        Map<String, Long> counts = new HashMap<>();
        for (QuestionRepository.DayRow row : questionRepository.aggregateDaily(firstDay.atStartOfDay(ZoneOffset.UTC).toInstant())) {
            counts.put(row.getDay(), value(row.getCnt()));
        }
        List<DailyCount> days = new ArrayList<>(TREND_DAYS);
        for (int i = 0; i < TREND_DAYS; i++) {
            String day = firstDay.plusDays(i).toString();
            days.add(new DailyCount(day, counts.getOrDefault(day, 0L)));
        }
        return days;
    }

    private static QuestionSummary toSummary(Question question) {
        boolean hasArabic = hasText(question.getFormulationAr()) || hasText(question.getFormulationDarija());
        return new QuestionSummary(question.getId(), question.getLabel(), question.getCategory(), question.getVolume(),
                question.getStatus(), hasArabic, question.getCreatedAt(), question.getUpdatedAt());
    }

    private static QaSummary toQaSummary(QaPair qa) {
        return new QaSummary(qa.getId(), qa.getRefQuestionFr(), qa.getRefQuestionAr(), qa.getVariants(),
                qa.getCategory(), qa.getStatus(), qa.getCreatedAt(), qa.getUpdatedAt());
    }

    private static long value(Long count) {
        return count == null ? 0L : count;
    }

    private static Instant startOfDay(String value) {
        if (!hasText(value)) {
            return null;
        }
        String trimmed = value.trim();
        if (trimmed.length() == 10) {
            return LocalDate.parse(trimmed).atStartOfDay(ZoneOffset.UTC).toInstant();
        }
        return Instant.parse(trimmed);
    }

    private static Instant endOfDay(String value) {
        if (!hasText(value)) {
            return null;
        }
        String trimmed = value.trim();
        if (trimmed.length() == 10) {
            return LocalDate.parse(trimmed).plusDays(1).atStartOfDay(ZoneOffset.UTC).toInstant();
        }
        return Instant.parse(trimmed);
    }

    private static boolean hasText(String value) {
        return value != null && !value.isBlank();
    }

    private static boolean isBlank(String value) {
        return value == null || value.isBlank();
    }
}
