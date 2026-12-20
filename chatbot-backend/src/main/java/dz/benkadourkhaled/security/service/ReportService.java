package dz.benkadourkhaled.security.service;

import dz.benkadourkhaled.security.entities.QaReport;
import dz.benkadourkhaled.security.payload.request.QaReportRequest;

import java.util.List;
import java.util.UUID;

public interface ReportService {

    List<QaReport> list(UUID qaId);

    QaReport create(QaReportRequest request);
}
