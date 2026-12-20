package dz.benkadourkhaled.security.service;

import dz.benkadourkhaled.security.payload.request.AdminUserCreateRequest;
import dz.benkadourkhaled.security.payload.request.AdminUserPatchRequest;
import dz.benkadourkhaled.security.payload.request.AdminUserPasswordRequest;
import dz.benkadourkhaled.security.payload.response.PageResponse;
import dz.benkadourkhaled.security.payload.response.UserSummary;

public interface AdminUserService {

    PageResponse<UserSummary> list(String q, String role, Boolean active, int page, int size);

    UserSummary create(AdminUserCreateRequest request);

    UserSummary update(Long id, AdminUserPatchRequest request);

    void resetPassword(Long id, AdminUserPasswordRequest request);
}
