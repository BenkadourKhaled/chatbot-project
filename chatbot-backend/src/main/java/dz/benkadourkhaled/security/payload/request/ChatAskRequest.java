package dz.benkadourkhaled.security.payload.request;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record ChatAskRequest(
        @NotBlank(message = "La question est obligatoire.")
        @Size(max = 1000, message = "La question ne peut pas dépasser 1000 caractères.")
        String question,

        @Pattern(regexp = "fr|ar|auto", flags = Pattern.Flag.CASE_INSENSITIVE,
                message = "Langue invalide (fr, ar ou auto).")
        String lang,

        @Min(1) @Max(10)
        Integer topK) {
}
