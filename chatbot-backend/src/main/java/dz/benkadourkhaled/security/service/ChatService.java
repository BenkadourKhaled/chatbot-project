package dz.benkadourkhaled.security.service;

import dz.benkadourkhaled.security.payload.request.ChatAskRequest;
import dz.benkadourkhaled.security.payload.response.ChatAnswerResponse;
import dz.benkadourkhaled.security.payload.response.ChatSearchResponse;

public interface ChatService {

    ChatAnswerResponse ask(ChatAskRequest request, boolean publicOnly);

    ChatSearchResponse search(String question, String lang, int page, int size, boolean publicOnly);
}
