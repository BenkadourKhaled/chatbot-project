package dz.benkadourkhaled.security.payload.request;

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
public class CategoryPatchRequest {

    @Size(max = 120, message = "labelFr is too long")
    private String labelFr;

    @Size(max = 120, message = "labelAr is too long")
    private String labelAr;

    @Pattern(regexp = "^(primary|secondary|accent|success|warning|error|neutral)$",
            message = "color must be one of: primary, secondary, accent, success, warning, error, neutral")
    private String color;

    @Size(max = 40, message = "icon is too long")
    private String icon;

    private Boolean active;

    private Integer sortOrder;
}
