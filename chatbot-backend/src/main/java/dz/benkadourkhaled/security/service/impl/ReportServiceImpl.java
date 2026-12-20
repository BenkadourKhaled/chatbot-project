package dz.benkadourkhaled.security.service.impl;

import dz.benkadourkhaled.security.entities.QaReport;
import dz.benkadourkhaled.security.payload.request.QaReportRequest;
import dz.benkadourkhaled.security.repository.QaReportRepository;
import dz.benkadourkhaled.security.service.ReportService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.UUID;

@Service
@Transactional
@RequiredArgsConstructor
public class ReportServiceImpl implements ReportService {

    private final QaReportRepository qaReportRepository;

    @Override
    @Transactional(readOnly = true)
    public List<QaReport> list(UUID qaId) {
        if (qaId != null) {
            return qaReportRepository.findByQaIdOrderByCreatedAtDesc(qaId);
        }
        return qaReportRepository.findAllByOrderByCreatedAtDesc();
    }

    @Override
    public QaReport create(QaReportRequest request) {
        QaReport report = QaReport.builder()
                .qaId(request.getQaId())
                .reason(request.getReason())
                .comment(request.getComment())
                .reporterRef(request.getReporterRef())
                .build();
        return qaReportRepository.save(report);
    }
}
