package dz.benkadourkhaled.security.payload.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class CategoryCreateRequest {

    @NotBlank(message = "code is required")
    @Pattern(regexp = "^[a-z0-9]+(-[a-z0-9]+)*$",
            message = "code must be a lowercase slug (a-z, 0-9, hyphens)")
    @Size(max = 80, message = "code is too long")
    private String code;

    @NotBlank(message = "labelFr is required")
    @Size(max = 120, message = "labelFr is too long")
    private String labelFr;

    @NotBlank(message = "labelAr is required")
    @Size(max = 120, message = "labelAr is too long")
    private String labelAr;

    @NotBlank(message = "color is required")
    @Pattern(regexp = "^(primary|secondary|accent|success|warning|error|neutral)$",
            message = "color must be one of: primary, secondary, accent, success, warning, error, neutral")
    private String color;

    @NotBlank(message = "icon is required")
    @Size(max = 40, message = "icon is too long")
    private String icon;

    private Integer sortOrder;
}
