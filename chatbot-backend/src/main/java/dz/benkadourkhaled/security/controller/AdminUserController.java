package dz.benkadourkhaled.security.controller;

import dz.benkadourkhaled.security.payload.request.AdminUserCreateRequest;
import dz.benkadourkhaled.security.payload.request.AdminUserPatchRequest;
import dz.benkadourkhaled.security.payload.request.AdminUserPasswordRequest;
import dz.benkadourkhaled.security.payload.response.PageResponse;
import dz.benkadourkhaled.security.payload.response.UserSummary;
import dz.benkadourkhaled.security.service.AdminUserService;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/admin/users")
@RequiredArgsConstructor
@PreAuthorize("hasRole('ADMIN')")
@Tag(name = "Administration", description = "User accounts (list, create, role/activation, password reset)")
public class AdminUserController {

    private final AdminUserService adminUserService;

    @GetMapping
    public PageResponse<UserSummary> list(
            @RequestParam(required = false) String q,
            @RequestParam(required = false) String role,
            @RequestParam(required = false) Boolean active,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        return adminUserService.list(q, role, active, page, size);
    }

    @PostMapping
    public ResponseEntity<UserSummary> create(@Valid @RequestBody AdminUserCreateRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(adminUserService.create(request));
    }

    @PatchMapping("/{id}")
    public UserSummary update(@PathVariable Long id, @RequestBody AdminUserPatchRequest request) {
        return adminUserService.update(id, request);
    }

    @PostMapping("/{id}/password")
    public ResponseEntity<Void> resetPassword(
            @PathVariable Long id, @Valid @RequestBody AdminUserPasswordRequest request) {
        adminUserService.resetPassword(id, request);
        return ResponseEntity.noContent().build();
    }
}
