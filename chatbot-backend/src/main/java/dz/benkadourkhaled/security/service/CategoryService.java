package dz.benkadourkhaled.security.service;

import dz.benkadourkhaled.security.payload.request.CategoryCreateRequest;
import dz.benkadourkhaled.security.payload.request.CategoryPatchRequest;
import dz.benkadourkhaled.security.payload.response.CategorySummary;

import java.util.List;

public interface CategoryService {

    List<CategorySummary> listAll();

    List<CategorySummary> search(String q, Boolean active, int page, int size);

    long count(String q, Boolean active);

    CategorySummary create(CategoryCreateRequest request);

    CategorySummary update(Long id, CategoryPatchRequest request);

    void deactivate(Long id);

    void delete(Long id);
}
