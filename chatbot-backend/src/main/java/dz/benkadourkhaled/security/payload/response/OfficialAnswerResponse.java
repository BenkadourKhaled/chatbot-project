package dz.benkadourkhaled.security.payload.response;

import java.util.UUID;

public record OfficialAnswerResponse(
        UUID qaId,
        String refQuestionFr,
        String refQuestionAr,
        String officialAnswer,
        String officialAnswerAr,
        String legalReference,
        String teleserviceLink,
        String category) {
}
