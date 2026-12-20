package dz.benkadourkhaled.security.repository;

import dz.benkadourkhaled.security.entities.KbChunk;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.UUID;

public interface KbChunkRepository extends JpaRepository<KbChunk, UUID> {

    long countByDocument_Id(UUID documentId);

    Page<KbChunk> findByDocument_Id(UUID documentId, Pageable pageable);

    @Modifying
    @Query("delete from KbChunk c where c.document.id = :documentId")
    int deleteByDocumentId(@Param("documentId") UUID documentId);
}
