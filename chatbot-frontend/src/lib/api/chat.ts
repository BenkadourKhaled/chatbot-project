/* ============================================================
   Chatbot API (`/api/v1/chat`).

   One request per question: the backend composes the answer from
   published Q/R and approved PDF chunks, and returns its citations
   and disclaimer with it. Nothing is cached here: every answer must
   reflect the current knowledge base.
   ============================================================ */

import { apiFetch, ApiError } from './client';
import { getAccessToken } from './tokens';
import type { ChatAnswer, ChatLanguage, ChatOfficialAnswer, ChatSource } from './types';

export interface ChatAskInput {
  question: string;
  lang: ChatLanguage;
  topK?: number;
}

export interface ChatAnswerMeta {
  answerMode: string;
  detectedLang: string;
  sources: ChatSource[];
  officialAnswers: ChatOfficialAnswer[];
  followUpQuestions: string[];
  disclaimer: string;
  latencyMs: number;
}

export interface ChatStreamHandlers {
  onMeta?: (meta: ChatAnswerMeta) => void;
  onDelta?: (text: string) => void;
  onDone?: (answer: ChatAnswer) => void;
}

/** Ask one question. Callers own cancellation through the signal. */
export function askChat(input: ChatAskInput, signal?: AbortSignal): Promise<ChatAnswer> {
  return apiFetch<ChatAnswer>('/chat/answer', {
    method: 'POST',
    body: input,
    signal,
  });
}

/**
 * Ask one question with a streaming response (SSE over POST).
 * Falls back to the caller's error handling on network/HTTP errors.
 */
export async function askChatStream(
  input: ChatAskInput,
  handlers: ChatStreamHandlers,
  signal?: AbortSignal
): Promise<ChatAnswer> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json', Accept: 'text/event-stream' };
  const token = getAccessToken();
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch('/api/v1/chat/answer/stream', {
    method: 'POST',
    headers,
    body: JSON.stringify(input),
    signal,
  });

  if (!res.ok) {
    let body: { message?: string; error?: string } | undefined;
    try { body = (await res.json()) as typeof body; } catch { /* ignore */ }
    throw new ApiError(res.status, body?.message || body?.error || `HTTP ${res.status}`);
  }
  if (!res.body) throw new ApiError(500, 'Empty stream response');

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let eventName = 'message';
  let dataLines: string[] = [];
  let finalAnswer: ChatAnswer | null = null;
  let meta: ChatAnswerMeta | null = null;
  let answerText = '';

  const dispatch = () => {
    if (dataLines.length === 0) return;
    const data = dataLines.join('\n');
    dataLines = [];
    try {
      if (eventName === 'meta') {
        meta = JSON.parse(data) as ChatAnswerMeta;
        handlers.onMeta?.(meta);
      } else if (eventName === 'delta') {
        const payload = JSON.parse(data) as { text?: string };
        const text = payload.text || '';
        answerText += text;
        handlers.onDelta?.(text);
      } else if (eventName === 'done') {
        finalAnswer = JSON.parse(data) as ChatAnswer;
        handlers.onDone?.(finalAnswer);
      } else if (eventName === 'error') {
        const payload = JSON.parse(data) as { message?: string };
        throw new ApiError(500, payload.message || 'stream_error');
      }
    } catch (e) {
      if (e instanceof ApiError) throw e;
      // Ignore malformed keepalive/partial payloads; final answer is authoritative.
    }
    eventName = 'message';
  };

  while (true) {
    const { done, value } = await reader.read();
    buffer += decoder.decode(value || new Uint8Array(), { stream: !done });
    const lines = buffer.split(/\r?\n/);
    buffer = lines.pop() ?? '';
    for (const line of lines) {
      if (line === '') {
        dispatch();
        continue;
      }
      if (line.startsWith('event:')) {
        eventName = line.slice(6).trim();
      } else if (line.startsWith('data:')) {
        dataLines.push(line.slice(5).trimStart());
      }
    }
    if (done) break;
  }
  // flush tail
  if (buffer.length > 0) {
    if (buffer.startsWith('data:')) dataLines.push(buffer.slice(5).trimStart());
  }
  dispatch();

  if (finalAnswer) return finalAnswer;
  if (meta) {
    const m: ChatAnswerMeta = meta;
    return { answer: answerText, ...m } as ChatAnswer;
  }
  throw new ApiError(500, 'Empty stream response');
}
