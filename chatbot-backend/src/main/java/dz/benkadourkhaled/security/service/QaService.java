package dz.benkadourkhaled.security.service;

import dz.benkadourkhaled.security.entities.QaPair;
import dz.benkadourkhaled.security.payload.request.QaPairRequest;
import dz.benkadourkhaled.security.payload.request.QaQuery;
import dz.benkadourkhaled.security.payload.response.PageResponse;
import dz.benkadourkhaled.security.payload.response.QaStats;

import java.util.List;
import java.util.UUID;

public interface QaService {

    List<QaPair> list(String status);

    PageResponse<?> search(QaQuery query, int page, int size);

    QaStats stats();

    QaPair get(UUID id);

    QaPair create(QaPairRequest request);

    QaPair update(UUID id, QaPairRequest request);
}
