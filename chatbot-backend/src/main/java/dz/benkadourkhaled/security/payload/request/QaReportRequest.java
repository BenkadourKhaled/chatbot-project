package dz.benkadourkhaled.security.payload.request;

import com.fasterxml.jackson.annotation.JsonProperty;
import jakarta.validation.constraints.NotBlank;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.UUID;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class QaReportRequest {

    @JsonProperty("qa_id")
    private UUID qaId;

    @NotBlank(message = "reason is required")
    private String reason;

    private String comment;

    @JsonProperty("reporter_ref")
    private String reporterRef;
}
