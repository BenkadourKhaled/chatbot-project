package dz.benkadourkhaled.security.controller;

import dz.benkadourkhaled.security.config.SecurityUtils;
import dz.benkadourkhaled.security.payload.request.ChatAskRequest;
import dz.benkadourkhaled.security.payload.response.ChatAnswerResponse;
import dz.benkadourkhaled.security.payload.response.ChatSearchResponse;
import dz.benkadourkhaled.security.service.ChatAuditService;
import dz.benkadourkhaled.security.service.ChatRateLimiter;
import dz.benkadourkhaled.security.service.ChatService;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.MediaType;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

import java.io.IOException;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

@RestController
@RequestMapping("/api/v1/chat")
@RequiredArgsConstructor
@PreAuthorize("isAuthenticated()")
@Tag(name = "Chatbot", description = "Questions over published Q/R and approved PDF documents")
public class ChatController {

    private final ChatService chatService;
    private final ChatRateLimiter rateLimiter;
    private final ChatAuditService auditService;

    private static final ExecutorService STREAM_EXECUTOR = Executors.newCachedThreadPool();

    @PostMapping("/answer")
    public ChatAnswerResponse answer(@Valid @RequestBody ChatAskRequest request,
                                     HttpServletRequest httpRequest) {
        rateLimiter.check(SecurityUtils.currentUserId(), httpRequest.getRemoteAddr());
        ChatAnswerResponse response = chatService.ask(request, false);
        auditService.answer(SecurityUtils.currentUserId(), request.question(), response);
        return response;
    }

    @PostMapping(value = "/answer/stream", produces = MediaType.TEXT_EVENT_STREAM_VALUE)
    public SseEmitter answerStream(@Valid @RequestBody ChatAskRequest request,
                                   HttpServletRequest httpRequest) {
        rateLimiter.check(SecurityUtils.currentUserId(), httpRequest.getRemoteAddr());
        SseEmitter emitter = new SseEmitter(0L);
        STREAM_EXECUTOR.execute(() -> {
            try {
                ChatAnswerResponse response = chatService.ask(request, false);
                auditService.answer(SecurityUtils.currentUserId(), request.question(), response);

                Map<String, Object> meta = new LinkedHashMap<>();
                meta.put("answerMode", response.answerMode());
                meta.put("detectedLang", response.detectedLang());
                meta.put("sources", response.sources());
                meta.put("officialAnswers", response.officialAnswers());
                meta.put("followUpQuestions", response.followUpQuestions());
                meta.put("disclaimer", response.disclaimer());
                meta.put("latencyMs", response.latencyMs());
                emitter.send(SseEmitter.event().name("meta").data(meta));

                String answer = response.answer() == null ? "" : response.answer();
                int chunkSize = 24;
                for (int i = 0; i < answer.length(); i += chunkSize) {
                    String delta = answer.substring(i, Math.min(answer.length(), i + chunkSize));
                    emitter.send(SseEmitter.event().name("delta").data(Map.of("text", delta)));
                    try {
                        Thread.sleep(18);
                    } catch (InterruptedException ie) {
                        Thread.currentThread().interrupt();
                        break;
                    }
                }

                emitter.send(SseEmitter.event().name("done").data(response));
                emitter.complete();
            } catch (Exception e) {
                try {
                    emitter.send(SseEmitter.event().name("error").data("{\"message\":\"stream_error\"}"));
                } catch (IOException ignored) {
                    // client disconnected
                }
                emitter.completeWithError(e);
            }
        });
        return emitter;
    }

    @GetMapping("/search")
    public ChatSearchResponse search(@RequestParam String q,
                                     @RequestParam(defaultValue = "auto") String lang,
                                     @RequestParam(defaultValue = "0") int page,
                                     @RequestParam(defaultValue = "8") int size,
                                     HttpServletRequest httpRequest) {
        rateLimiter.check(SecurityUtils.currentUserId(), httpRequest.getRemoteAddr());
        return chatService.search(q, lang, page, size, false);
    }
}
