/* ============================================================
   CNAS - Chatbot API (`/api/v1/chat`).

   One request per question: the backend composes the answer from
   published Q/R and approved PDF chunks, and returns its citations
   and disclaimer with it. Nothing is cached here: every answer must
   reflect the current knowledge base.
   ============================================================ */

import { apiFetch } from './client';
import type { ChatAnswer, ChatLanguage } from './types';

export interface ChatAskInput {
  question: string;
  lang: ChatLanguage;
  topK?: number;
}

/** Ask one question. Callers own cancellation through the signal. */
export function askChat(input: ChatAskInput, signal?: AbortSignal): Promise<ChatAnswer> {
  return apiFetch<ChatAnswer>('/chat/answer', {
    method: 'POST',
    body: input,
    signal,
  });
}
