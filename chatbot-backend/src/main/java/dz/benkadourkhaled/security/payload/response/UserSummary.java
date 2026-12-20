package dz.benkadourkhaled.security.payload.response;

import dz.benkadourkhaled.security.entities.User;

public record UserSummary(Long id, String firstname, String lastname, String email, String role, boolean active) {

    public static UserSummary from(User user) {
        return new UserSummary(
                user.getId(),
                user.getFirstname(),
                user.getLastname(),
                user.getEmail(),
                user.getRole().getName(),
                user.isActive());
    }
}
