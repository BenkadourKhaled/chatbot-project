package dz.benkadourkhaled.security.repository;

import dz.benkadourkhaled.security.entities.User;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface UserRepository extends JpaRepository<User, Long> {

    @EntityGraph(attributePaths = {"role", "role.privileges"})
    Optional<User> findByEmail(String email);

    @Query("select u.id from User u where u.role.name in :roleNames")
    List<Long> findIdsByRoleNameIn(@Param("roleNames") Collection<String> roleNames);

    @Query(
            value = """
                    select u from User u
                    join fetch u.role r
                    where (:q is null
                           or lower(u.email) like :q escape '!'
                           or lower(u.firstname) like :q escape '!'
                           or lower(u.lastname) like :q escape '!')
                      and (:role is null or r.name = :role)
                      and (:active is null or u.active = :active)
                    """,
            countQuery = """
                    select count(u) from User u
                    join u.role r
                    where (:q is null
                           or lower(u.email) like :q escape '!'
                           or lower(u.firstname) like :q escape '!'
                           or lower(u.lastname) like :q escape '!')
                      and (:role is null or r.name = :role)
                      and (:active is null or u.active = :active)
                    """)
    Page<User> search(@Param("q") String q,
                      @Param("role") String role,
                      @Param("active") Boolean active,
                      Pageable pageable);

    @Query("select count(u) from User u where u.role.name = 'ADMIN' and u.active = true and u.id <> :id")
    long countOtherActiveAdmins(@Param("id") Long id);
}
