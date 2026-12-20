package dz.benkadourkhaled.security.service;

import dz.benkadourkhaled.security.entities.Question;
import dz.benkadourkhaled.security.payload.request.QuestionCreateRequest;
import dz.benkadourkhaled.security.payload.request.QuestionPatchRequest;
import dz.benkadourkhaled.security.payload.request.QuestionQuery;
import dz.benkadourkhaled.security.payload.response.PageResponse;
import dz.benkadourkhaled.security.payload.response.QaCoverage;
import dz.benkadourkhaled.security.payload.response.QuestionStats;

import java.util.Collection;
import java.util.List;
import java.util.UUID;

public interface QuestionService {

    List<Question> list(String sort);

    PageResponse<?> search(QuestionQuery query, int page, int size);

    QuestionStats stats();

    Question get(UUID id);

    List<QaCoverage> coverage(Collection<UUID> questionIds);

    Question create(QuestionCreateRequest request);

    Question patch(UUID id, QuestionPatchRequest request);

    void delete(UUID id);
}
