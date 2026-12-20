package dz.benkadourkhaled.security.controller;

import dz.benkadourkhaled.security.payload.request.CategoryCreateRequest;
import dz.benkadourkhaled.security.payload.request.CategoryPatchRequest;
import dz.benkadourkhaled.security.payload.response.CategorySummary;
import dz.benkadourkhaled.security.payload.response.PageResponse;
import dz.benkadourkhaled.security.service.CategoryService;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/v1/admin/categories")
@RequiredArgsConstructor
@PreAuthorize("hasRole('ADMIN')")
@Tag(name = "Administration", description = "Category management (list, create, update, deactivate)")
public class CategoryController {

    private final CategoryService categoryService;

    @GetMapping
    public List<CategorySummary> listAll() {
        return categoryService.listAll();
    }

    @GetMapping("/search")
    public PageResponse<CategorySummary> search(
            @RequestParam(required = false) String q,
            @RequestParam(required = false) Boolean active,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "50") int size) {
        int safePage = Math.max(page, 0);
        int safeSize = Math.min(Math.max(size, 1), 200);
        List<CategorySummary> items = categoryService.search(q, active, safePage, safeSize);
        long total = categoryService.count(q, active);
        return PageResponse.of(items, total, safePage, safeSize);
    }

    @PostMapping
    public ResponseEntity<CategorySummary> create(@Valid @RequestBody CategoryCreateRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(categoryService.create(request));
    }

    @PatchMapping("/{id}")
    public CategorySummary update(@PathVariable Long id, @Valid @RequestBody CategoryPatchRequest request) {
        return categoryService.update(id, request);
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deactivate(@PathVariable Long id) {
        categoryService.deactivate(id);
        return ResponseEntity.noContent().build();
    }

    @DeleteMapping("/{id}/permanent")
    public ResponseEntity<Void> hardDelete(@PathVariable Long id) {
        categoryService.delete(id);
        return ResponseEntity.noContent().build();
    }
}
