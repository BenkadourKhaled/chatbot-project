package dz.benkadourkhaled.security.payload.request;

import dz.benkadourkhaled.security.validation.StrongPassword;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class AdminUserCreateRequest {

    @NotBlank(message = "firstname is required")
    @Size(max = 60, message = "firstname is too long")
    private String firstname;

    @NotBlank(message = "lastname is required")
    @Size(max = 60, message = "lastname is too long")
    private String lastname;

    @NotBlank(message = "email is required")
    @Email(message = "email format is not valid")
    @Size(max = 255, message = "email is too long")
    private String email;

    @NotBlank(message = "password is required")
    @StrongPassword
    private String password;

    @NotBlank(message = "role is required")
    private String role;
}
