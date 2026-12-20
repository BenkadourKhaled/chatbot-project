package dz.benkadourkhaled.security.service;

import java.util.List;
import java.util.UUID;

public record QaHit(
        UUID id,
        String refQuestionFr,
        String refQuestionAr,
        String officialAnswer,
        String officialAnswerAr,
        String legalReference,
        String teleserviceLink,
        String category,
        List<String> variants,
        double score) {
}
