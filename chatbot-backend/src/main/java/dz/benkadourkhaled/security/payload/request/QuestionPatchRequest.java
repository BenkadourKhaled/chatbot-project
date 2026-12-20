package dz.benkadourkhaled.security.payload.request;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class QuestionPatchRequest {

    private String status;
    private String category;
    private Integer volume;
}
