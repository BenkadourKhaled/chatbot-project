package dz.benkadourkhaled.security.repository;

import dz.benkadourkhaled.security.entities.QaPair;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.UUID;

public interface QaPairRepository extends JpaRepository<QaPair, UUID>, JpaSpecificationExecutor<QaPair> {

    List<QaPair> findAllByOrderByUpdatedAtDesc();

    List<QaPair> findByStatusOrderByUpdatedAtDesc(String status);

    Page<QaPair> findByStatus(String status, Pageable pageable);

    long countByStatus(String status);

    @Query("select count(q) from QaPair q where q.status = :status and q.createdAt >= :from")
    long countByStatusSince(@Param("status") String status, @Param("from") Instant from);

    interface CategoryCountRow {
        String getCategory();

        Long getCnt();
    }

    @Query(value = "select category as category, count(*) as cnt from qa_pairs "
            + "where status = 'published' group by category order by cnt desc", nativeQuery = true)
    List<CategoryCountRow> aggregatePublishedByCategory();

    @Query("select max(q.updatedAt) from QaPair q where q.status = :status")
    Instant findLastUpdatedAt(@Param("status") String status);

    interface CoverageRow {
        UUID getQuestionId();

        UUID getQaId();
    }

    @Query(value = """
            SELECT src.question_id AS "questionId", qa.id AS "qaId"
            FROM qa_pairs qa
            CROSS JOIN LATERAL unnest(qa.source_question_ids) AS src(question_id)
            WHERE qa.status = 'published'
              AND src.question_id IN (:ids)
            """, nativeQuery = true)
    List<CoverageRow> findCoverage(@Param("ids") Collection<UUID> ids);
}
