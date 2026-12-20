package dz.benkadourkhaled.security.repository;

import dz.benkadourkhaled.security.entities.Category;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface CategoryRepository extends JpaRepository<Category, Long> {

    Optional<Category> findByCode(String code);

    boolean existsByCode(String code);

    List<Category> findByActiveTrueOrderBySortOrderAscIdAsc();

    @Query(
            value = """
                    select c from Category c
                    where (:q is null
                           or lower(c.code) like :q escape '!'
                           or lower(c.labelFr) like :q escape '!'
                           or lower(c.labelAr) like :q escape '!')
                      and (:active is null or c.active = :active)
                    """,
            countQuery = """
                    select count(c) from Category c
                    where (:q is null
                           or lower(c.code) like :q escape '!'
                           or lower(c.labelFr) like :q escape '!'
                           or lower(c.labelAr) like :q escape '!')
                      and (:active is null or c.active = :active)
                    """)
    Page<Category> search(@Param("q") String q,
                          @Param("active") Boolean active,
                          Pageable pageable);
}
