package dz.benkadourkhaled.security.controller;

import dz.benkadourkhaled.security.payload.request.KbApprovalRequest;
import dz.benkadourkhaled.security.payload.response.KbChunkSummary;
import dz.benkadourkhaled.security.payload.response.KbDocumentSummary;
import dz.benkadourkhaled.security.payload.response.KbUploadResponse;
import dz.benkadourkhaled.security.payload.response.PageResponse;
import dz.benkadourkhaled.security.service.KbDocumentService;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RequestPart;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

import java.util.UUID;

@RestController
@RequestMapping("/api/v1/admin/kb/documents")
@RequiredArgsConstructor
@PreAuthorize("hasRole('ADMIN')")
@Tag(name = "Administration", description = "Knowledge-base PDF ingestion, reindexing and approval")
public class KbDocumentController {

    private final KbDocumentService documentService;

    @GetMapping
    public PageResponse<KbDocumentSummary> list(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "50") int size) {
        int safePage = Math.max(page, 0);
        int safeSize = Math.min(Math.max(size, 1), 200);
        return documentService.search(safePage, safeSize);
    }

    @PostMapping(consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<KbUploadResponse> upload(@RequestPart("file") MultipartFile file) {
        KbDocumentService.UploadResult result = documentService.upload(file);
        return ResponseEntity
                .status(result.created() ? HttpStatus.CREATED : HttpStatus.OK)
                .body(new KbUploadResponse(result.document(), result.created()));
    }

    @PostMapping("/{id}/reindex")
    public ResponseEntity<KbDocumentSummary> reindex(@PathVariable UUID id) {
        return ResponseEntity.accepted().body(documentService.reindex(id));
    }

    @PatchMapping("/{id}/approval")
    public KbDocumentSummary approval(@PathVariable UUID id,
                                      @RequestBody @Valid KbApprovalRequest request) {
        return documentService.updateApproval(id, Boolean.TRUE.equals(request.approved()), request.visibility());
    }

    @GetMapping("/{id}/chunks")
    public PageResponse<KbChunkSummary> chunks(
            @PathVariable UUID id,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        int safePage = Math.max(page, 0);
        int safeSize = Math.min(Math.max(size, 1), 100);
        return documentService.chunks(id, safePage, safeSize);
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(@PathVariable UUID id) {
        documentService.delete(id);
        return ResponseEntity.noContent().build();
    }
}
