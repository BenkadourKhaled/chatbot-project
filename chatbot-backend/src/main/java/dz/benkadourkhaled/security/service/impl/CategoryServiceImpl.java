package dz.benkadourkhaled.security.service.impl;

import dz.benkadourkhaled.security.entities.Category;
import dz.benkadourkhaled.security.exception.AdminResourceException;
import dz.benkadourkhaled.security.payload.request.CategoryCreateRequest;
import dz.benkadourkhaled.security.payload.request.CategoryPatchRequest;
import dz.benkadourkhaled.security.payload.response.CategorySummary;
import dz.benkadourkhaled.security.repository.CategoryRepository;
import dz.benkadourkhaled.security.service.CategoryService;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Locale;

@Service
@Transactional
@RequiredArgsConstructor
public class CategoryServiceImpl implements CategoryService {

    private static final Sort LIST_SORT = Sort.by(Sort.Direction.ASC, "sortOrder")
            .and(Sort.by(Sort.Direction.ASC, "id"));

    private final CategoryRepository categoryRepository;

    @Override
    public List<CategorySummary> listAll() {
        return categoryRepository.findByActiveTrueOrderBySortOrderAscIdAsc()
                .stream().map(CategorySummary::from).toList();
    }

    @Override
    public List<CategorySummary> search(String q, Boolean active, int page, int size) {
        int safePage = Math.max(page, 0);
        int safeSize = Math.min(Math.max(size, 1), 200);
        Page<Category> result = categoryRepository.search(
                likeNeedle(q), active, PageRequest.of(safePage, safeSize, LIST_SORT));
        return result.getContent().stream().map(CategorySummary::from).toList();
    }

    @Override
    public long count(String q, Boolean active) {
        return categoryRepository.search(likeNeedle(q), active, PageRequest.of(0, 1)).getTotalElements();
    }

    @Override
    public CategorySummary create(CategoryCreateRequest request) {
        String code = request.getCode().trim().toLowerCase(Locale.ROOT);
        if (categoryRepository.existsByCode(code)) {
            throw AdminResourceException.conflict("A category with this code already exists.");
        }
        Category category = Category.builder()
                .code(code)
                .labelFr(request.getLabelFr().trim())
                .labelAr(request.getLabelAr().trim())
                .color(request.getColor())
                .icon(request.getIcon())
                .active(true)
                .sortOrder(request.getSortOrder() != null ? request.getSortOrder() : 0)
                .build();
        return CategorySummary.from(categoryRepository.save(category));
    }

    @Override
    public CategorySummary update(Long id, CategoryPatchRequest request) {
        Category category = categoryRepository.findById(id)
                .orElseThrow(() -> AdminResourceException.notFound("No category with id " + id + "."));

        boolean nothing = request.getLabelFr() == null
                && request.getLabelAr() == null
                && request.getColor() == null
                && request.getIcon() == null
                && request.getActive() == null
                && request.getSortOrder() == null;
        if (nothing) {
            throw AdminResourceException.badRequest(
                    "Nothing to update: provide at least one field.");
        }

        if (request.getLabelFr() != null) category.setLabelFr(request.getLabelFr().trim());
        if (request.getLabelAr() != null) category.setLabelAr(request.getLabelAr().trim());
        if (request.getColor() != null) category.setColor(request.getColor());
        if (request.getIcon() != null) category.setIcon(request.getIcon());
        if (request.getActive() != null) category.setActive(request.getActive());
        if (request.getSortOrder() != null) category.setSortOrder(request.getSortOrder());

        return CategorySummary.from(categoryRepository.save(category));
    }

    @Override
    public void deactivate(Long id) {
        Category category = categoryRepository.findById(id)
                .orElseThrow(() -> AdminResourceException.notFound("No category with id " + id + "."));
        category.setActive(false);
        categoryRepository.save(category);
    }

    @Override
    public void delete(Long id) {
        if (!categoryRepository.existsById(id)) {
            throw AdminResourceException.notFound("No category with id " + id + ".");
        }
        categoryRepository.deleteById(id);
    }

    private String likeNeedle(String q) {
        if (q == null || q.isBlank()) {
            return null;
        }
        return "%" + q.trim().toLowerCase(Locale.ROOT)
                .replace("!", "!!")
                .replace("%", "!%")
                .replace("_", "!_") + "%";
    }
}
