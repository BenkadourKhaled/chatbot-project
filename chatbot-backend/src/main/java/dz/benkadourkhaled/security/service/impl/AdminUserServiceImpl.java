package dz.benkadourkhaled.security.service.impl;

import dz.benkadourkhaled.security.config.AuthenticatedUserCache;
import dz.benkadourkhaled.security.config.SecurityUtils;
import dz.benkadourkhaled.security.entities.Role;
import dz.benkadourkhaled.security.entities.User;
import dz.benkadourkhaled.security.exception.AdminResourceException;
import dz.benkadourkhaled.security.payload.request.AdminUserCreateRequest;
import dz.benkadourkhaled.security.payload.request.AdminUserPatchRequest;
import dz.benkadourkhaled.security.payload.request.AdminUserPasswordRequest;
import dz.benkadourkhaled.security.payload.response.PageResponse;
import dz.benkadourkhaled.security.payload.response.UserSummary;
import dz.benkadourkhaled.security.repository.RefreshTokenRepository;
import dz.benkadourkhaled.security.repository.RoleRepository;
import dz.benkadourkhaled.security.repository.UserRepository;
import dz.benkadourkhaled.security.service.AdminUserService;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Locale;

@Service
@Transactional
@RequiredArgsConstructor
public class AdminUserServiceImpl implements AdminUserService {

    private static final Sort LIST_SORT = Sort.by(Sort.Direction.ASC, "lastname")
            .and(Sort.by(Sort.Direction.ASC, "firstname"))
            .and(Sort.by(Sort.Direction.ASC, "id"));

    private static final int MAX_PAGE_SIZE = 200;
    private static final String ADMIN_ROLE = "ADMIN";

    private final UserRepository userRepository;
    private final RoleRepository roleRepository;
    private final RefreshTokenRepository refreshTokenRepository;
    private final PasswordEncoder passwordEncoder;
    private final AuthenticatedUserCache authUserCache;

    @Override
    public PageResponse<UserSummary> list(String q, String role, Boolean active, int page, int size) {
        int safePage = Math.max(page, 0);
        int safeSize = Math.min(Math.max(size, 1), MAX_PAGE_SIZE);
        Page<User> result = userRepository.search(
                likeNeedle(q),
                (role == null || role.isBlank()) ? null : role.trim().toUpperCase(Locale.ROOT),
                active,
                PageRequest.of(safePage, safeSize, LIST_SORT));
        return PageResponse.of(
                result.getContent().stream().map(UserSummary::from).toList(),
                result.getTotalElements(),
                safePage,
                safeSize);
    }

    @Override
    public UserSummary create(AdminUserCreateRequest request) {
        String email = request.getEmail().trim().toLowerCase(Locale.ROOT);
        if (userRepository.findByEmail(email).isPresent()) {
            throw AdminResourceException.conflict("An account with this email already exists.");
        }
        User user = User.builder()
                .firstname(request.getFirstname().trim())
                .lastname(request.getLastname().trim())
                .email(email)
                .password(passwordEncoder.encode(request.getPassword()))
                .role(resolveRole(request.getRole()))
                .active(true)
                .build();
        return UserSummary.from(userRepository.save(user));
    }

    @Override
    public UserSummary update(Long id, AdminUserPatchRequest request) {
        boolean roleChanged = request.getRole() != null && !request.getRole().isBlank();
        if (!roleChanged && request.getActive() == null) {
            throw AdminResourceException.badRequest("Nothing to update: provide 'role' and/or 'active'.");
        }
        User user = find(id);

        Long callerId = SecurityUtils.currentUserId();
        boolean self = callerId != null && callerId.equals(id);
        if (self) {
            if (roleChanged) {
                throw AdminResourceException.badRequest("You cannot change your own role.");
            }
            if (Boolean.FALSE.equals(request.getActive())) {
                throw AdminResourceException.badRequest("You cannot deactivate your own account.");
            }
        }

        Role newRole = roleChanged ? resolveRole(request.getRole()) : null;
        boolean becomesInactive = Boolean.FALSE.equals(request.getActive());
        boolean leavesAdmin = newRole != null && !ADMIN_ROLE.equals(newRole.getName());
        if ((becomesInactive || leavesAdmin) && ADMIN_ROLE.equals(user.getRole().getName())
                && userRepository.countOtherActiveAdmins(id) == 0) {
            throw AdminResourceException.conflict("At least one active administrator must remain.");
        }

        if (newRole != null) {
            user.setRole(newRole);
        }
        if (request.getActive() != null && request.getActive() != user.isActive()) {
            user.setActive(request.getActive());
            if (becomesInactive) {
                revokeSessions(id);
            }
        }
        userRepository.save(user);
        authUserCache.evict(user.getEmail());
        return UserSummary.from(user);
    }

    @Override
    public void resetPassword(Long id, AdminUserPasswordRequest request) {
        User user = find(id);
        user.setPassword(passwordEncoder.encode(request.getPassword()));
        userRepository.save(user);
        authUserCache.evict(user.getEmail());
        revokeSessions(id);
    }

    private User find(Long id) {
        return userRepository.findById(id)
                .orElseThrow(() -> AdminResourceException.notFound("No account with id " + id + "."));
    }

    private Role resolveRole(String roleName) {
        String name = roleName.trim().toUpperCase(Locale.ROOT);
        return roleRepository.findByName(name)
                .orElseThrow(() -> AdminResourceException.badRequest("Unknown role: " + name));
    }

    private void revokeSessions(Long userId) {
        refreshTokenRepository.deleteByUser_Id(userId);
    }

    private String likeNeedle(String q) {
        if (q == null || q.isBlank()) {
            return null;
        }
        return "%" + q.trim().toLowerCase(Locale.ROOT)
                .replace("!", "!!")
                .replace("%", "!%")
                .replace("_", "!_") + "%";
    }
}
