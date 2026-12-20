package dz.benkadourkhaled.security.repository;

import dz.benkadourkhaled.security.entities.QaReport;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface QaReportRepository extends JpaRepository<QaReport, UUID> {

    List<QaReport> findAllByOrderByCreatedAtDesc();

    List<QaReport> findByQaIdOrderByCreatedAtDesc(UUID qaId);
}
