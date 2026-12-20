package dz.benkadourkhaled.security.payload.request;

import com.fasterxml.jackson.annotation.JsonProperty;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.UUID;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class QaPairRequest {

    @JsonProperty("ref_question_fr")
    private String refQuestionFr;

    @JsonProperty("ref_question_ar")
    private String refQuestionAr;

    private String[] variants;

    @JsonProperty("official_answer")
    private String officialAnswer;

    @JsonProperty("official_answer_ar")
    private String officialAnswerAr;

    @JsonProperty("legal_reference")
    private String legalReference;

    @JsonProperty("teleservice_link")
    private String teleserviceLink;

    private String category;
    private String status;

    @JsonProperty("source_question_ids")
    private UUID[] sourceQuestionIds;
}
