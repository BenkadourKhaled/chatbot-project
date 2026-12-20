package dz.benkadourkhaled.security.payload.request;

import com.fasterxml.jackson.annotation.JsonProperty;
import jakarta.validation.constraints.NotBlank;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class QuestionCreateRequest {

    @NotBlank(message = "label is required")
    private String label;

    private String category;

    @JsonProperty("formulation_fr")
    private String formulationFr;

    @JsonProperty("formulation_ar")
    private String formulationAr;

    @JsonProperty("formulation_darija")
    private String formulationDarija;

    @JsonProperty("guichet_response")
    private String guichetResponse;

    private Integer volume;
    private String status;

    @JsonProperty("agent_name")
    private String agentName;

    private String wilaya;
    private String agency;
}
