/* ============================================================
   Agent chatbot screen.

   An authenticated agent asks one question at a time. The backend
   answers only from published Q/R and approved PDF chunks, returns
   numbered citations and an explicit refusal (`NO_ANSWER`) when no
   official source matches.

   Privacy rules enforced here:
     - the question text is never persisted (no local/session storage),
     - the local DLP rules block obvious personal data before sending,
     - no question or answer is written to the console.
   ============================================================ */

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
} from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  BadgeCheck,
  BookOpen,
  Bot,
  Copy,
  ExternalLink,
  FileSearch,
  FileText,
  Info,
  Languages,
  Loader2,
  LockKeyhole,
  MessageSquare,
  RotateCcw,
  Scale,
  Send,
  ShieldCheck,
} from 'lucide-react';
import { useI18n } from '@/config/I18nProvider';
import { useConfig } from '@/config/ConfigProvider';
import { askChatStream } from '@/lib/api/chat';
import { ApiError } from '@/lib/api/client';
import type { ChatAnswer, ChatLanguage, ChatSource } from '@/lib/api/types';
import { checkDlp } from '@/lib/dlp';
import { searchPublishedQa } from '@/lib/qa';
import { copyText, isSafeHttpUrl } from '@/lib/safe';
import { Badge } from '@/design/Badge';
import { Button } from '@/design/Button';
import { RichText } from '@/design/RichText';
import { toastError, toastSuccess, toastWarning } from '@/design/Toast';

type ChatTurn =
  | { id: string; role: 'user'; text: string }
  | { id: string; role: 'assistant'; response: ChatAnswer };

type ChatError = {
  kind: 'pii' | 'rate' | 'network';
  message: string;
  /** The question kept for a retry; never rendered in the error bubble. */
  question: string;
};

const MAX_QUESTION_LENGTH = 1000;
const TOP_K = 5;

function TrustChip({ icon, label }: { icon: ReactNode; label: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-neutral-200 bg-neutral-50 px-2.5 py-1 text-[11px] font-medium text-neutral-600">
      <span className="flex-shrink-0 text-neutral-400">{icon}</span>
      {label}
    </span>
  );
}

export function Chatbot() {
  const { t, lang } = useI18n();
  const { config } = useConfig();
  const chatbotCfg = config.chatbot;
  const chatbotName = lang === 'ar' ? chatbotCfg.nameAr : chatbotCfg.nameFr;

  const [turns, setTurns] = useState<ChatTurn[]>([]);
  const [draft, setDraft] = useState('');
  const [chatLang, setChatLang] = useState<ChatLanguage>('auto');
  const [pending, setPending] = useState(false);
  const [streamingId, setStreamingId] = useState<string | null>(null);
  const [error, setError] = useState<ChatError | null>(null);
  const [suggestions, setSuggestions] = useState<string[]>([]);

  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const abortRef = useRef<AbortController | null>(null);
  const seqRef = useRef(0);

  const nextId = useCallback(() => {
    seqRef.current += 1;
    return `turn-${seqRef.current}`;
  }, []);

  /* Suggested questions: configured suggestions first, then recent published Q/R. */
  useEffect(() => {
    const configured = (chatbotCfg.suggestions || [])
      .filter((s) => s.active && (s.fr.trim() || s.ar.trim()))
      .map((s) => (lang === 'ar' ? (s.ar || s.fr) : (s.fr || s.ar)))
      .filter(Boolean)
      .slice(0, Math.max(1, chatbotCfg.maxSuggestions || 4));
    if (configured.length > 0) {
      setSuggestions(configured);
      return;
    }

    const controller = new AbortController();
    let active = true;
    searchPublishedQa({ page: 0, size: 4, sort: 'recent', dir: 'desc' }, controller.signal)
      .then((page) => {
        if (!active) return;
        const values: string[] = [];
        for (const qa of page.items) {
          const value = lang === 'ar' ? qa.questionAr || qa.questionFr : qa.questionFr;
          if (value && !values.includes(value)) values.push(value);
        }
        setSuggestions(values.slice(0, Math.max(1, chatbotCfg.maxSuggestions || 4)));
      })
      .catch(() => {
        if (active && !controller.signal.aborted) setSuggestions([]);
      });
    return () => {
      active = false;
      controller.abort();
    };
  }, [lang, chatbotCfg.suggestions, chatbotCfg.maxSuggestions]);

  // Scroll only the message pane; the page itself must not jump.
  useEffect(() => {
    const list = listRef.current;
    if (list) list.scrollTop = list.scrollHeight;
  }, [turns, pending, error]);

  // Abort an in-flight answer when the screen unmounts (route change/logout).
  useEffect(() => () => abortRef.current?.abort(), []);

  const requestAnswer = useCallback(
    async (question: string) => {
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;
      setPending(true);
      setError(null);

      const turnId = nextId();
      const startedAt = performance.now();
      let seeded = false;
      setStreamingId(turnId);
      const seed = (patch: Partial<ChatAnswer>) => {
        setTurns((prev) => {
          const idx = prev.findIndex((x) => x.id === turnId);
          const base: ChatAnswer = idx >= 0 && prev[idx].role === 'assistant'
            ? (prev[idx] as Extract<ChatTurn, { role: 'assistant' }>).response
            : {
                answer: '',
                answerMode: 'PENDING',
                detectedLang: chatLang === 'ar' ? 'ar' : 'fr',
                sources: [],
                officialAnswers: [],
                followUpQuestions: [],
                disclaimer: '',
                latencyMs: 0,
              };
          const nextTurn: Extract<ChatTurn, { role: 'assistant' }> = {
            id: turnId,
            role: 'assistant',
            response: { ...base, ...patch },
          };
          if (idx >= 0) {
            const copy = prev.slice();
            copy[idx] = nextTurn;
            return copy;
          }
          return [...prev, nextTurn];
        });
        seeded = true;
      };

      try {
        const response = await askChatStream(
          { question, lang: chatLang, topK: TOP_K },
          {
            onMeta: (meta) => {
              if (controller.signal.aborted) return;
              setPending(false);
              seed({ ...meta, answer: '' });
            },
            onDelta: (text) => {
              if (controller.signal.aborted) return;
              setPending(false);
              setTurns((prev) => {
                const idx = prev.findIndex((x) => x.id === turnId);
                if (idx < 0) return prev;
                const cur = prev[idx];
                if (cur.role !== 'assistant') return prev;
                const copy = prev.slice();
                copy[idx] = { ...cur, response: { ...cur.response, answer: cur.response.answer + text } };
                return copy;
              });
              if (!seeded) seed({});
            },
            onDone: (finalAnswer) => {
              if (controller.signal.aborted) return;
              setPending(false);
              setStreamingId(null);
              seed({ ...finalAnswer, latencyMs: finalAnswer.latencyMs || Math.round(performance.now() - startedAt) });
            },
          },
          controller.signal
        );
        if (controller.signal.aborted) return;
        setPending(false);
        setStreamingId(null);
        seed({ ...response, latencyMs: response.latencyMs || Math.round(performance.now() - startedAt) });
      } catch (err) {
        if (controller.signal.aborted) return;
        setStreamingId(null);
        setTurns((prev) => prev.filter((x) => !(x.id === turnId && x.role === 'assistant' && !x.response.answer)));
        const status = err instanceof ApiError ? err.status : 0;
        setError({
          kind: status === 429 ? 'rate' : 'network',
          message: status === 429 ? t('chatbot.error-rate') : t('chatbot.error-network'),
          question,
        });
      } finally {
        if (abortRef.current === controller) abortRef.current = null;
        if (!controller.signal.aborted) {
          setPending(false);
          setStreamingId((cur) => (cur === turnId ? null : cur));
          window.setTimeout(() => inputRef.current?.focus(), 0);
        }
      }
    },
    [chatLang, nextId, t]
  );

  const submitQuestion = useCallback(
    (raw: string) => {
      const question = raw.trim();
      if (!question || pending || streamingId) return;

      const dlp = checkDlp(question, config.dlpRules);
      if (!dlp.passed || dlp.warnings.length > 0) {
        toastWarning(t('toast.dlp-warned'));
        setError({ kind: 'pii', message: t('chatbot.pii-blocked'), question });
        window.setTimeout(() => inputRef.current?.focus(), 0);
        return;
      }

      setDraft('');
      setError(null);
      setTurns((prev) => [...prev, { id: nextId(), role: 'user', text: question }]);
      void requestAnswer(question);
    },
    [config.dlpRules, nextId, pending, requestAnswer, streamingId, t]
  );

  const handleSend = useCallback(() => submitQuestion(draft), [draft, submitQuestion]);

  const handleRetry = useCallback(() => {
    if (!error || error.kind === 'pii' || pending) return;
    void requestAnswer(error.question);
  }, [error, pending, requestAnswer]);

  const handleReset = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
    seqRef.current = 0;
    setPending(false);
    setTurns([]);
    setError(null);
    setDraft('');
    window.setTimeout(() => inputRef.current?.focus(), 0);
  }, []);

  const handleCopy = useCallback(
    async (text: string) => {
      const ok = await copyText(text);
      if (ok) toastSuccess(t('chatbot.copied'));
      else toastError(t('chatbot.copy-failed'));
    },
    [t]
  );

  const onKeyDown = (event: ReactKeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      handleSend();
    }
  };

  const answerFrame = (mode: string) => {
    if (mode === 'PENDING') {
      return {
        label: t('chatbot.sending'),
        icon: <Loader2 size={14} className="animate-spin" />,
        accent: 'border-s-4 border-s-primary-400',
        labelColor: 'text-primary-600',
        badge: (
          <Badge color="primary" icon={<Loader2 size={12} className="animate-spin" />}>
            {t('chatbot.sending')}
          </Badge>
        ),
      };
    }
    if (mode === 'SMALLTALK') {
      return {
        label: 'Assistant',
        icon: <Bot size={14} />,
        accent: 'border-s-4 border-s-secondary-400',
        labelColor: 'text-secondary-700',
        badge: (
          <Badge color="secondary" icon={<Bot size={12} />}>
            Assistant
          </Badge>
        ),
      };
    }
    if (mode === 'OFFICIAL_QA') {
      return {
        label: t('chatbot.answer-official-title'),
        icon: <BadgeCheck size={14} />,
        accent: 'border-s-4 border-s-success-500',
        labelColor: 'text-success-600',
        badge: (
          <Badge color="success" icon={<BadgeCheck size={12} />}>
            {t('chatbot.mode-official')}
          </Badge>
        ),
      };
    }
    if (mode === 'EXTRACTIVE') {
      return {
        label: t('chatbot.answer-extractive-title'),
        icon: <FileSearch size={14} />,
        accent: 'border-s-4 border-s-accent-500',
        labelColor: 'text-accent-700',
        badge: (
          <Badge color="accent" icon={<FileText size={12} />}>
            {t('chatbot.mode-extractive')}
          </Badge>
        ),
      };
    }
    if (mode === 'LLM') {
      return {
        label: t('chatbot.mode-llm'),
        icon: <Bot size={14} />,
        accent: 'border-s-4 border-s-warning-500',
        labelColor: 'text-warning-600',
        badge: (
          <Badge color="warning" icon={<Bot size={12} />}>
            {t('chatbot.mode-llm')}
          </Badge>
        ),
      };
    }
    return {
      label: t('chatbot.answer-none-title'),
      icon: <Info size={14} />,
      accent: 'border-s-4 border-s-neutral-300',
      labelColor: 'text-neutral-500',
      badge: (
        <Badge color="neutral" icon={<AlertTriangle size={12} />}>
          {t('chatbot.mode-none')}
        </Badge>
      ),
    };
  };

  const sourceTypeBadge = (source: ChatSource) =>
    source.type === 'QA' ? (
      <Badge color="primary" icon={<BookOpen size={12} />}>
        {t('chatbot.source-qa')}
      </Badge>
    ) : (
      <Badge color="neutral" icon={<FileText size={12} />}>
        {t('chatbot.source-pdf')}
      </Badge>
    );

  const renderSource = (source: ChatSource, index: number) => {
    const title = source.title || source.fileName || t('chatbot.untitled');
    const isQa = source.type === 'QA';
    return (
      <li
        key={`${source.type}-${source.id}-${source.page ?? 'na'}-${index}`}
        className="rounded-lg border border-neutral-200 bg-neutral-50/70 p-3 transition-colors hover:border-neutral-300 hover:bg-white"
      >
        <div className="flex items-start gap-2.5">
          <span className="tnum mt-0.5 inline-flex h-5 min-w-5 flex-shrink-0 items-center justify-center rounded-full border border-neutral-200 bg-white px-1 text-[11px] font-semibold text-neutral-600">
            {index + 1}
          </span>

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5">
              {sourceTypeBadge(source)}
              {isQa && (
                <Badge color="success" icon={<ShieldCheck size={11} />}>
                  {t('chatbot.verified')}
                </Badge>
              )}
              {source.ocr && <Badge color="warning">{t('chatbot.source-ocr')}</Badge>}
            </div>

            {!isQa && (
              <p dir="auto" className="mt-1.5 break-words text-sm font-medium leading-snug text-neutral-800">
                {title}
              </p>
            )}

            {!isQa && source.snippet && (
              <p
                dir="auto"
                className="mt-1 line-clamp-4 whitespace-pre-wrap break-words text-xs leading-relaxed text-neutral-600"
                title={source.snippet}
              >
                {source.snippet}
              </p>
            )}

            <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-neutral-500">
              {source.fileName && (
                <span className="inline-flex items-center gap-1">
                  <FileText size={11} className="flex-shrink-0" />
                  <span dir="auto" className="break-all">
                    {source.fileName}
                  </span>
                  {source.page != null && <span>Â· {t('chatbot.source-page', { page: source.page })}</span>}
                </span>
              )}
              {source.legalReference && (
                <span className="inline-flex items-center gap-1">
                  <Scale size={11} className="flex-shrink-0" />
                  <span dir="auto">{source.legalReference}</span>
                </span>
              )}
              {source.teleserviceLink && isSafeHttpUrl(source.teleserviceLink) && (
                <a
                  href={source.teleserviceLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-medium text-secondary-600 hover:text-secondary-800 hover:underline"
                >
                  <ExternalLink size={11} className="flex-shrink-0" />
                  {t('qa.open-teleservice')}
                </a>
              )}
            </div>
          </div>
        </div>
      </li>
    );
  };

  const renderAssistant = (turn: Extract<ChatTurn, { role: 'assistant' }>) => {
    const response = turn.response;
    const frame = answerFrame(response.answerMode);
    const latency =
      response.latencyMs >= 1000
        ? `${(response.latencyMs / 1000).toFixed(1)} s`
        : `${response.latencyMs} ms`;

    return (
      <div key={turn.id} className="flex items-start gap-2.5 app-animate-slide-up">
        <div className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-primary-500 to-primary-700 text-white shadow-sm">
          <Bot size={16} />
        </div>

        <div className="min-w-0 flex-1">
          <div className="mb-1.5 flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="text-xs font-semibold text-neutral-700">{chatbotName}</span>
            {frame.badge}
            <span className="text-[11px] text-neutral-400">
              {response.detectedLang === 'ar' ? t('chatbot.lang-ar') : t('chatbot.lang-fr')}
            </span>
            <span className="text-[11px] text-neutral-300">Â·</span>
            <span className="tnum text-[11px] text-neutral-400">{latency}</span>
            <div className="flex-1" />
            <button
              type="button"
              onClick={() => void handleCopy(response.answer)}
              title={t('chatbot.copy-answer')}
              aria-label={t('chatbot.copy-answer')}
              className="rounded-md p-1.5 text-neutral-400 transition-colors hover:bg-neutral-100 hover:text-neutral-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500"
            >
              <Copy size={15} />
            </button>
          </div>

          <div
            className={`overflow-hidden rounded-xl border border-neutral-200 bg-white shadow-sm ${frame.accent}`}
          >
            <div className="px-4 py-3.5">
              <p
                className={`mb-2 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide ${frame.labelColor}`}
              >
                {frame.icon}
                {frame.label}
              </p>

              <div dir="auto" className="text-[15px] leading-7 text-neutral-800">
                {response.answer ? (
                  <RichText text={response.answer} />
                ) : (
                  <span className="text-neutral-400">{t('chatbot.sending')}</span>
                )}
                {streamingId === turn.id && (
                  <span className="ms-1 inline-block h-4 w-1.5 animate-pulse rounded-sm bg-primary-500 align-middle" aria-hidden="true" />
                )}
              </div>

              {chatbotCfg.showSources && response.sources.length > 0 && (
                <div className="mt-4 border-t border-neutral-100 pt-3">
                  <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-neutral-500">
                    <BookOpen size={13} className="text-neutral-400" />
                    {t('chatbot.sources', { count: response.sources.length })}
                  </p>
                  <ol className="mt-2 space-y-2">
                    {response.sources.map((source, index) => renderSource(source, index))}
                  </ol>
                </div>
              )}

              {response.followUpQuestions.length > 0 && (
                <div className="mt-3 border-t border-neutral-100 pt-3">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-neutral-500">
                    {t('chatbot.follow-ups')}
                  </p>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {response.followUpQuestions.map((question, index) => (
                      <button
                        key={`${turn.id}-follow-${index}`}
                        type="button"
                        onClick={() => submitQuestion(question)}
                        disabled={pending || !!streamingId}
                        className="inline-flex max-w-full items-center gap-1.5 rounded-full border border-neutral-200 bg-white px-3 py-1.5 text-start text-xs text-neutral-600 transition-colors hover:border-primary-300 hover:bg-primary-50/50 hover:text-primary-700 disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        <ArrowUpRight size={12} className="flex-shrink-0 text-neutral-400" />
                        <span dir="auto" className="truncate">
                          {question}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {chatbotCfg.showDisclaimer && response.disclaimer && (
                <div className="mt-3 flex items-start gap-2 rounded-md border border-neutral-200 bg-neutral-50 px-3 py-2">
                  <ShieldCheck size={13} className="mt-0.5 flex-shrink-0 text-neutral-400" />
                  <p className="text-[11px] leading-relaxed text-neutral-500">
                    <span className="font-semibold text-neutral-600">
                      {t('chatbot.disclaimer-label')} :
                    </span>{' '}
                    {response.disclaimer}
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  };

  const emptyConversation = turns.length === 0 && !pending && !error;
  const langOptions: Array<{ value: ChatLanguage; label: string }> = [
    { value: 'auto', label: t('chatbot.lang-auto') },
    { value: 'fr', label: t('chatbot.lang-fr') },
    { value: 'ar', label: t('chatbot.lang-ar') },
  ];

  return (
    <div className="w-full px-4 py-5 sm:px-6">
      <div className="mx-auto flex max-w-5xl flex-col gap-4">
        <header className="overflow-hidden rounded-xl border border-neutral-200 bg-white shadow-sm">
          <div className="flex flex-wrap items-start justify-between gap-3 bg-gradient-to-r from-primary-50 via-white to-secondary-50 px-4 py-4 sm:px-5">
            <div className="flex items-start gap-3">
              <div className="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-primary-600 to-primary-800 text-white shadow-md shadow-primary-900/10">
                <Bot size={22} />
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="text-xl font-semibold tracking-tight text-neutral-900">
                    {chatbotName}
                  </h1>
                  <Badge color="success" icon={<ShieldCheck size={12} />}>
                    {t('chatbot.official-badge')}
                  </Badge>
                </div>
                <p className="mt-1 max-w-2xl text-sm leading-relaxed text-neutral-600">
                  {t('chatbot.subtitle')}
                </p>
              </div>
            </div>

            {turns.length > 0 && (
              <Button
                variant="outline"
                size="sm"
                icon={<RotateCcw size={14} />}
                onClick={handleReset}
                disabled={pending || !!streamingId}
              >
                {t('chatbot.new-conversation')}
              </Button>
            )}
          </div>

          {chatbotCfg.showTrustBadges && (
            <div className="flex flex-wrap items-center gap-1.5 border-t border-neutral-100 bg-white px-4 py-2 sm:px-5">
              <TrustChip icon={<BadgeCheck size={12} />} label={t('chatbot.trust-official')} />
              <TrustChip icon={<BookOpen size={12} />} label={t('chatbot.trust-cited')} />
              <TrustChip icon={<LockKeyhole size={12} />} label={t('chatbot.trust-private')} />
              <TrustChip icon={<Languages size={12} />} label={t('chatbot.trust-bilingual')} />
            </div>
          )}
        </header>

        <section className="flex h-[calc(100vh-17rem)] min-h-[440px] flex-col overflow-hidden rounded-xl border border-neutral-200 bg-white shadow-sm">
          <div
            ref={listRef}
            role="log"
            aria-live="polite"
            aria-busy={pending}
            aria-label={chatbotName}
            className="flex-1 space-y-5 overflow-y-auto bg-neutral-50/70 p-4 sm:p-5"
          >
            {emptyConversation && (
              <div className="flex flex-col items-center justify-center px-2 py-8 text-center sm:py-12">
                <div className="relative">
                  <div className="absolute inset-0 rounded-full bg-primary-200/60 blur-2xl scale-150" />
                  <div className="relative flex h-20 w-20 items-center justify-center rounded-3xl bg-gradient-to-br from-primary-500 via-primary-600 to-primary-800 text-white shadow-xl shadow-primary-900/20 ring-4 ring-white">
                    <Bot size={36} />
                  </div>
                </div>

                <p className="mt-6 text-[11px] font-semibold uppercase tracking-[0.2em] text-primary-600">
                  {lang === 'ar' ? chatbotCfg.welcomeEyebrowAr : chatbotCfg.welcomeEyebrowFr}
                </p>
                <h2 className="mt-2 text-2xl font-semibold tracking-tight text-neutral-900">
                  {lang === 'ar' ? chatbotCfg.welcomeTitleAr : chatbotCfg.welcomeTitleFr}
                </h2>
                <p className="mt-3 max-w-xl text-sm leading-relaxed text-neutral-500">
                  {lang === 'ar' ? chatbotCfg.welcomeDescAr : chatbotCfg.welcomeDescFr}
                </p>

                {chatbotCfg.showSuggestions && suggestions.length > 0 && (
                  <div className="mt-8 w-full max-w-2xl text-start">
                    <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-neutral-400">
                      {t('chatbot.suggestions')}
                    </p>
                    <div className="grid gap-2 sm:grid-cols-2">
                      {suggestions.map((question) => (
                        <button
                          key={question}
                          type="button"
                          onClick={() => submitQuestion(question)}
                          className="group flex items-start gap-3 rounded-xl border border-neutral-200/80 bg-white p-3.5 text-start shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-primary-300 hover:shadow-md focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500"
                        >
                          <span className="mt-0.5 flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-lg bg-primary-50 text-primary-600 transition-colors group-hover:bg-primary-100">
                            <MessageSquare size={15} />
                          </span>
                          <span dir="auto" className="min-w-0 flex-1 text-start text-sm leading-snug text-neutral-700 line-clamp-2">
                            {question}
                          </span>
                          <ArrowUpRight
                            size={14}
                            className="mt-1 flex-shrink-0 text-neutral-300 transition-all group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-primary-500"
                          />
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <div className="mt-6 inline-flex max-w-xl items-center gap-2 rounded-full border border-neutral-200 bg-white/80 px-4 py-2 text-start shadow-sm backdrop-blur">
                  <LockKeyhole size={14} className="flex-shrink-0 text-primary-500" />
                  <p className="text-[11px] leading-relaxed text-neutral-500">{t('chatbot.privacy')}</p>
                </div>
              </div>
            )}

            {turns.map((turn) =>
              turn.role === 'user' ? (
                <div key={turn.id} className="flex justify-end">
                  <div
                    dir="auto"
                    className="max-w-[85%] whitespace-pre-wrap break-words rounded-2xl rounded-te-md bg-gradient-to-br from-primary-600 to-primary-700 px-4 py-2.5 text-sm leading-relaxed text-white shadow-sm"
                  >
                    {turn.text}
                  </div>
                </div>
              ) : (
                renderAssistant(turn)
              )
            )}

            {pending && (
              <div className="flex items-start gap-2.5" role="status">
                <div className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-primary-500 to-primary-700 text-white shadow-sm">
                  <Bot size={16} />
                </div>
                <div className="inline-flex items-center gap-2 rounded-xl border border-neutral-200 bg-white px-4 py-3 text-sm text-neutral-500 shadow-sm">
                  <Loader2 size={15} className="animate-spin text-primary-500" />
                  <span>{t('chatbot.sending')}</span>
                </div>
              </div>
            )}

            {error && (
              <div className="flex items-start gap-2.5" role="alert">
                <div className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full bg-error-100 text-error-600">
                  <AlertTriangle size={16} />
                </div>
                <div className="min-w-0 flex-1 rounded-xl border border-error-100 bg-error-50 px-4 py-3">
                  <p className="text-sm font-medium text-error-700">
                    {error.kind === 'pii' ? t('chatbot.pii-title') : t('chatbot.error-title')}
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-error-600">{error.message}</p>
                  {error.kind !== 'pii' && (
                    <Button
                      variant="outline"
                      size="sm"
                      icon={<RotateCcw size={14} />}
                      onClick={handleRetry}
                      disabled={pending || !!streamingId}
                      className="mt-2.5 border-error-500 text-error-700 hover:bg-error-100"
                    >
                      {t('chatbot.error-retry')}
                    </Button>
                  )}
                </div>
              </div>
            )}
          </div>

          <div className="border-t border-neutral-200 bg-white px-3 py-3 sm:px-4">
            <div className="flex items-end gap-2">
              <label htmlFor="chatbot-question" className="sr-only">
                {t('chatbot.placeholder')}
              </label>
              <div className="relative min-w-0 flex-1">
                <textarea
                  id="chatbot-question"
                  ref={inputRef}
                  rows={2}
                  maxLength={MAX_QUESTION_LENGTH}
                  value={draft}
                  onChange={(event) => setDraft(event.target.value)}
                  onKeyDown={onKeyDown}
                  disabled={pending || !!streamingId}
                  dir="auto"
                  placeholder={t('chatbot.placeholder')}
                  className="max-h-36 min-h-[56px] w-full resize-none rounded-xl border border-neutral-300 bg-white px-3 py-2.5 pe-14 text-sm text-neutral-800 transition-all duration-fast placeholder:text-neutral-500 focus:border-primary-500 focus:shadow-[0_0_0_2px_#fff,0_0_0_4px_var(--app-primary-600)] focus:outline-none disabled:bg-neutral-100 disabled:text-neutral-400"
                />
                {draft.length > 900 && (
                  <span className="tnum pointer-events-none absolute bottom-2 end-3 text-[10px] text-neutral-400">
                    {draft.length}/{MAX_QUESTION_LENGTH}
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={handleSend}
                disabled={pending || !!streamingId || draft.trim().length === 0}
                title={t('chatbot.send')}
                aria-label={t('chatbot.send')}
                className="inline-flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-primary-600 to-primary-700 text-white shadow-sm transition-all hover:from-primary-700 hover:to-primary-800 active:from-primary-800 active:to-primary-900 focus:outline-none focus-visible:shadow-[0_0_0_2px_#fff,0_0_0_4px_var(--app-primary-600)] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {pending ? (
                  <Loader2 size={18} className="animate-spin" />
                ) : (
                  <Send size={18} className="rtl:-scale-x-100" />
                )}
              </button>
            </div>

            <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
              <p className="flex min-w-0 items-start gap-1 text-[11px] leading-relaxed text-neutral-500">
                <ShieldCheck size={13} className="mt-0.5 flex-shrink-0 text-neutral-400" />
                <span>{t('chatbot.privacy')}</span>
              </p>

              <div
                role="group"
                aria-label={t('chatbot.lang-label')}
                className="inline-flex flex-shrink-0 rounded-lg border border-neutral-200 bg-neutral-50 p-0.5"
              >
                {langOptions.map((option) => {
                  const active = chatLang === option.value;
                  return (
                    <button
                      key={option.value}
                      type="button"
                      onClick={() => setChatLang(option.value)}
                      aria-pressed={active}
                      className={[
                        'rounded-md px-2.5 py-1 text-xs font-medium transition-colors',
                        active
                          ? 'bg-white text-primary-700 shadow-sm'
                          : 'text-neutral-500 hover:text-neutral-700',
                      ].join(' ')}
                    >
                      {option.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <p className="mt-1.5 flex items-center justify-between gap-2 text-[11px] text-neutral-400">
              <span>{t('chatbot.placeholder-hint')}</span>
            </p>
          </div>
        </section>
      </div>
    </div>
  );
}
