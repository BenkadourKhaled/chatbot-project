package dz.benkadourkhaled.security.repository;

import dz.benkadourkhaled.security.entities.Question;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.UUID;

public interface QuestionRepository extends JpaRepository<Question, UUID>, JpaSpecificationExecutor<Question> {

    List<Question> findAllByOrderByVolumeDesc();

    List<Question> findAllByOrderByCreatedAtDesc();

    long countByStatus(String status);

    interface StatusRow {
        String getStatus();

        Long getCnt();

        Long getVolume();
    }

    interface CategoryRow {
        String getCategory();

        Long getQuestions();

        Long getVolume();

        Long getPublished();
    }

    interface LabelRow {
        String getLabel();

        Long getVolume();
    }

    interface DayRow {
        String getDay();

        Long getCnt();
    }

    @Query(value = "select coalesce(sum(volume), 0) from questions", nativeQuery = true)
    long totalVolume();

    @Query(value = "select status as status, count(*) as cnt, coalesce(sum(volume), 0) as volume "
            + "from questions group by status", nativeQuery = true)
    List<StatusRow> aggregateByStatus();

    @Query(value = "select category as category, count(*) as questions, coalesce(sum(volume), 0) as volume, "
            + "count(*) filter (where status = 'PUBLISHED') as published "
            + "from questions group by category", nativeQuery = true)
    List<CategoryRow> aggregateByCategory();

    @Query(value = "select wilaya as label, coalesce(sum(volume), 0) as volume "
            + "from questions group by wilaya order by volume desc limit :limit", nativeQuery = true)
    List<LabelRow> aggregateByWilaya(@Param("limit") int limit);

    @Query(value = "select agency as label, coalesce(sum(volume), 0) as volume "
            + "from questions group by agency order by volume desc limit :limit", nativeQuery = true)
    List<LabelRow> aggregateByAgency(@Param("limit") int limit);

    @Query(value = "select to_char(created_at, 'YYYY-MM-DD') as day, count(*) as cnt "
            + "from questions where created_at >= :from group by 1 order by 1", nativeQuery = true)
    List<DayRow> aggregateDaily(@Param("from") Instant from);

    @Query("select distinct q.userId from Question q where q.id in :ids and q.userId is not null")
    List<Long> findUserIdsByIdIn(@Param("ids") Collection<UUID> ids);
}
