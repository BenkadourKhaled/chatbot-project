package dz.benkadourkhaled.security.controller;

import dz.benkadourkhaled.security.entities.QaPair;
import dz.benkadourkhaled.security.payload.request.QaPairRequest;
import dz.benkadourkhaled.security.payload.request.QaQuery;
import dz.benkadourkhaled.security.payload.response.PageResponse;
import dz.benkadourkhaled.security.payload.response.QaStats;
import dz.benkadourkhaled.security.service.QaService;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/qa")
@RequiredArgsConstructor
@Tag(name = "Q/R", description = "Question/Answer pairs (published answers, conversion, edition)")
public class QaController {

    private final QaService qaService;

    @GetMapping
    public List<QaPair> list(@RequestParam(required = false) String status) {
        return qaService.list(status);
    }

    @GetMapping("/search")
    public PageResponse<?> search(
            @RequestParam(required = false) String q,
            @RequestParam(required = false) String status,
            @RequestParam(required = false) String category,
            @RequestParam(required = false) String dir,
            @RequestParam(required = false) String fields,
            @RequestParam(required = false) String lang,
            @RequestParam(required = false) String publishedFrom,
            @RequestParam(required = false) String sort,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "50") int size) {
        QaQuery query = new QaQuery(q, status, category, dir, "full".equals(fields),
                lang, publishedFrom, sort);
        return qaService.search(query, page, size);
    }

    @GetMapping("/stats")
    public QaStats stats() {
        return qaService.stats();
    }

    @GetMapping("/{id}")
    public QaPair get(@PathVariable UUID id) {
        return qaService.get(id);
    }

    @PostMapping
    public ResponseEntity<QaPair> create(@RequestBody QaPairRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(qaService.create(request));
    }

    @PutMapping("/{id}")
    public QaPair update(@PathVariable UUID id, @RequestBody QaPairRequest request) {
        return qaService.update(id, request);
    }
}
