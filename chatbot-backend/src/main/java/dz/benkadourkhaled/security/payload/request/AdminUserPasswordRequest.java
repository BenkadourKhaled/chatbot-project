package dz.benkadourkhaled.security.payload.request;

import dz.benkadourkhaled.security.validation.StrongPassword;
import jakarta.validation.constraints.NotBlank;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class AdminUserPasswordRequest {

    @NotBlank(message = "password is required")
    @StrongPassword
    private String password;
}
