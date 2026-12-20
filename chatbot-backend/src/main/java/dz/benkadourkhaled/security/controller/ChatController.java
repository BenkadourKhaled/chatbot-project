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
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/chat")
@RequiredArgsConstructor
@PreAuthorize("isAuthenticated()")
@Tag(name = "Chatbot", description = "Questions over published Q/R and approved PDF documents")
public class ChatController {

    private final ChatService chatService;
    private final ChatRateLimiter rateLimiter;
    private final ChatAuditService auditService;

    @PostMapping("/answer")
    public ChatAnswerResponse answer(@Valid @RequestBody ChatAskRequest request,
                                     HttpServletRequest httpRequest) {
        rateLimiter.check(SecurityUtils.currentUserId(), httpRequest.getRemoteAddr());
        ChatAnswerResponse response = chatService.ask(request, false);
        auditService.answer(SecurityUtils.currentUserId(), request.question(), response);
        return response;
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
