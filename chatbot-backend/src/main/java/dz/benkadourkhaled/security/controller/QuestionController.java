package dz.benkadourkhaled.security.controller;

import dz.benkadourkhaled.security.entities.Question;
import dz.benkadourkhaled.security.payload.request.QuestionCreateRequest;
import dz.benkadourkhaled.security.payload.request.QuestionPatchRequest;
import dz.benkadourkhaled.security.payload.request.QuestionQuery;
import dz.benkadourkhaled.security.payload.response.PageResponse;
import dz.benkadourkhaled.security.payload.response.QaCoverage;
import dz.benkadourkhaled.security.payload.response.QuestionStats;
import dz.benkadourkhaled.security.service.QuestionService;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/questions")
@RequiredArgsConstructor
@Tag(name = "Questions", description = "Collected questions (quick entry, import, pipeline, data quality)")
public class QuestionController {

    private final QuestionService questionService;

    @GetMapping
    public List<Question> list(@RequestParam(required = false) String sort) {
        return questionService.list(sort);
    }

    @GetMapping("/search")
    public PageResponse<?> search(
            @RequestParam(required = false) String q,
            @RequestParam(required = false) String status,
            @RequestParam(required = false) String category,
            @RequestParam(required = false) String createdFrom,
            @RequestParam(required = false) String createdTo,
            @RequestParam(required = false) String issue,
            @RequestParam(required = false) String sort,
            @RequestParam(required = false) String dir,
            @RequestParam(required = false) Boolean mine,
            @RequestParam(required = false) Integer volumeFrom,
            @RequestParam(required = false) String fields,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "50") int size) {
        QuestionQuery query = new QuestionQuery(
                q, status, category, createdFrom, createdTo, issue, sort, dir,
                Boolean.TRUE.equals(mine), volumeFrom, "full".equals(fields));
        return questionService.search(query, page, size);
    }

    @GetMapping("/stats")
    public QuestionStats stats() {
        return questionService.stats();
    }

    private static final int MAX_COVERAGE_IDS = 200;

    @GetMapping("/coverage")
    public List<QaCoverage> coverage(@RequestParam String ids) {
        return questionService.coverage(parseIds(ids));
    }

    private static Set<UUID> parseIds(String raw) {
        if (raw == null || raw.isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "ids is required");
        }
        LinkedHashSet<UUID> parsed = new LinkedHashSet<>();
        for (String part : raw.split(",")) {
            String trimmed = part.trim();
            if (trimmed.isEmpty()) {
                continue;
            }
            try {
                parsed.add(UUID.fromString(trimmed));
            } catch (IllegalArgumentException exception) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid question id: " + trimmed);
            }
            if (parsed.size() > MAX_COVERAGE_IDS) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Too many ids (max " + MAX_COVERAGE_IDS + ")");
            }
        }
        if (parsed.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "ids is required");
        }
        return parsed;
    }

    @GetMapping("/{id}")
    public Question get(@PathVariable UUID id) {
        return questionService.get(id);
    }

    @PostMapping
    public ResponseEntity<Question> create(@Valid @RequestBody QuestionCreateRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(questionService.create(request));
    }

    @PatchMapping("/{id}")
    public Question patch(@PathVariable UUID id, @RequestBody QuestionPatchRequest request) {
        return questionService.patch(id, request);
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(@PathVariable UUID id) {
        questionService.delete(id);
        return ResponseEntity.noContent().build();
    }
}
