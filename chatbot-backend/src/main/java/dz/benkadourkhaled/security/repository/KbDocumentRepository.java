package dz.benkadourkhaled.security.repository;

import dz.benkadourkhaled.security.entities.KbDocument;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface KbDocumentRepository extends JpaRepository<KbDocument, UUID> {

    Optional<KbDocument> findBySha256(String sha256);

    @Query("select d from KbDocument d where d.ingestionStatus in :statuses and d.createdAt < :before")
    List<KbDocument> findStale(@Param("statuses") Collection<String> statuses,
                               @Param("before") Instant before);
}
