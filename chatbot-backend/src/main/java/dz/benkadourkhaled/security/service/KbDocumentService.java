package dz.benkadourkhaled.security.service;

import dz.benkadourkhaled.security.payload.response.KbChunkSummary;
import dz.benkadourkhaled.security.payload.response.KbDocumentSummary;
import dz.benkadourkhaled.security.payload.response.PageResponse;
import org.springframework.web.multipart.MultipartFile;

import java.util.UUID;

public interface KbDocumentService {

    PageResponse<KbDocumentSummary> search(int page, int size);

    UploadResult upload(MultipartFile file);

    void delete(UUID id);

    KbDocumentSummary reindex(UUID id);

    KbDocumentSummary updateApproval(UUID id, boolean approved, String visibility);

    PageResponse<KbChunkSummary> chunks(UUID id, int page, int size);

    record UploadResult(KbDocumentSummary document, boolean created) {
    }
}
