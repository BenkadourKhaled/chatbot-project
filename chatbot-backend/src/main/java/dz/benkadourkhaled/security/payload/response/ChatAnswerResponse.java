package dz.benkadourkhaled.security.payload.response;

import java.util.List;

public record ChatAnswerResponse(
        String answer,
        String answerMode,
        String detectedLang,
        List<ChatSourceResponse> sources,
        List<OfficialAnswerResponse> officialAnswers,
        List<String> followUpQuestions,
        String disclaimer,
        long latencyMs) {
}
