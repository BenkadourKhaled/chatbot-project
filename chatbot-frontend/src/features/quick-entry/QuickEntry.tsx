import { useState, useEffect, useMemo, useRef } from 'react';
import {
  Plus, Search, AlertTriangle, ShieldAlert, Clock, Tags,
  ChevronLeft, ChevronRight, BookOpen,
} from 'lucide-react';
import { useI18n } from '@/config/I18nProvider';
import { useConfig } from '@/config/ConfigProvider';
import { type LabelSuggestion } from '@/config/schema';
import { defaultLabelSuggestions } from '@/config/labelSuggestions';
import {
  searchQuestions, searchQuestionsFull, createQuestion, patchQuestion,
  questionCoverage,
  QUICK_ENTRY_PAGE_SIZE, QUICK_ENTRY_DEFAULT_PARAMS,
} from '@/lib/api/questions';
import type { Question } from '@/lib/api/types';
import { getIcon } from '@/lib/icons';
import { checkDlp } from '@/lib/dlp';
import { matchesShortcut } from '@/lib/shortcuts';
import { replaceHash } from '@/lib/nav';
import { fetchPublishedQaById, type QaPublished } from '@/lib/qa';
import { Button } from '@/design/Button';
import { Input, Textarea, Select } from '@/design/Input';
import { Badge } from '@/design/Badge';
import { Chip } from '@/design/Chip';
import { Drawer } from '@/design/Drawer';
import { toastSuccess, toastError } from '@/design/Toast';
import { QaDetailDrawer } from '@/features/official-answers/QaDetailDrawer';

const PAGE_SIZE = QUICK_ENTRY_PAGE_SIZE;
const SEARCH_DEBOUNCE_MS = 250;
const DEFAULT_OPEN_ANSWER_SHORTCUT = 'Alt+O';

/** Compact page numbers with ellipsis, e.g. 1 … 4 5 6 … 12 */
function pageWindow(current: number, total: number): (number | '…')[] {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
  const pages: (number | '…')[] = [1];
  const start = Math.max(2, current - 1);
  const end = Math.min(total - 1, current + 1);
  if (start > 2) pages.push('…');
  for (let p = start; p <= end; p++) pages.push(p);
  if (end < total - 1) pages.push('…');
  pages.push(total);
  return pages;
}

export function QuickEntry({ prefill }: { prefill?: string }) {
  const { t, lang, dir } = useI18n();
  const { config } = useConfig();
  const [search, setSearch] = useState('');
  // Debounced copy of `search`: only this one reaches the request.
  const [query, setQuery] = useState('');
  const [questions, setQuestions] = useState<Question[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [activeCategory, setActiveCategory] = useState<string | null>(null);
  const [todayCount, setTodayCount] = useState(0);
  const [flashId, setFlashId] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  // Bumped after a write to force the page (and today's counter) to refetch.
  const [reloadKey, setReloadKey] = useState(0);
  const [selectedIndex, setSelectedIndex] = useState(0);
  // Page-scoped coverage (§3.2 arbitrage): which served questions sit behind
  // a published Q/R, as a question id -> qa id map.
  const [coverage, setCoverage] = useState<Map<string, string>>(new Map());
  const [qaDrawer, setQaDrawer] = useState<QaPublished | null>(null);
  // Always holds the freshest page, so rapid clicks increment correctly.
  const questionsRef = useRef<Question[]>([]);

  const activeCategories = config.categories.filter((c) => c.active);

  // --- Pagination (server-side, `PAGE_SIZE` rows per page) ---
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const pageItems = questions;
  const rangeStart = total === 0 ? 0 : (currentPage - 1) * PAGE_SIZE + 1;
  const rangeEnd = Math.min(currentPage * PAGE_SIZE, total);

  // Debounce typing so a keystroke does not fire one request each; the search
  // itself happens on the server, so we wait for a small pause.
  useEffect(() => {
    const id = window.setTimeout(() => {
      setQuery(search);
      setPage(1);
    }, SEARCH_DEBOUNCE_MS);
    return () => window.clearTimeout(id);
  }, [search]);

  // One paged request per (page, filter) change: the server searches, sorts and
  // slices, so the screen never downloads the whole table (50 000 rows) again.
  // Aborting keeps a fast typist from rendering an out-of-date page.
  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    searchQuestionsFull(
      {
        ...QUICK_ENTRY_DEFAULT_PARAMS,
        page: currentPage - 1,
        ...(query.trim() ? { q: query.trim() } : {}),
        ...(activeCategory ? { category: activeCategory } : {}),
      },
      controller.signal
    )
      .then((res) => {
        if (!active) return;
        setQuestions(res.items);
        setTotal(res.total);
      })
      .catch(() => {
        if (active && !controller.signal.aborted) toastError(t('toast.error'));
      })
      .finally(() => {
        // Only the first load shows skeletons: later pages swap in place, which
        // keeps a search feeling instant instead of flashing the placeholder.
        if (active) setLoading(false);
      });
    return () => {
      active = false;
      controller.abort();
    };
  }, [currentPage, query, activeCategory, reloadKey, t]);

  // Today's captures: one filtered count instead of downloading the list.
  useEffect(() => {
    const controller = new AbortController();
    const today = new Date().toISOString().slice(0, 10);
    searchQuestions({ createdFrom: today, size: 1 }, controller.signal)
      .then((res) => setTodayCount(res.total))
      .catch(() => undefined);
    return () => controller.abort();
  }, [reloadKey]);

  /** Ids of the served page, joined: the coverage effect key. A live re-rank
      keeps the same ids in a new order, so it must not refetch coverage. */
  const coverageKey = useMemo(() => questions.map((q) => q.id).join('|'), [questions]);

  // Page-scoped coverage (§3.2): one tiny request per (page, filter) change.
  useEffect(() => {
    if (coverageKey === '') {
      setCoverage(new Map());
      return undefined;
    }
    let cancelled = false;
    questionCoverage(coverageKey.split('|'))
      .then((pairs) => {
        if (!cancelled) setCoverage(new Map(pairs.map((p) => [p.question_id, p.qa_id])));
      })
      .catch(() => {
        if (!cancelled) setCoverage(new Map());
      });
    return () => {
      cancelled = true;
    };
  }, [coverageKey]);

  // Keep the ref in sync with the rendered page.
  useEffect(() => {
    questionsRef.current = questions;
  }, [questions]);

  // Never stay on a page the current filter no longer has (e.g. after a search
  // narrows the result set, or a question is added or removed).
  useEffect(() => {
    if (page > totalPages) setPage(totalPages);
  }, [page, totalPages]);

  // Reset the keyboard selection when the visible set changes.
  useEffect(() => {
    setSelectedIndex(0);
  }, [search, activeCategory, pageItems.length]);

  const PrevChevron = dir === 'rtl' ? ChevronRight : ChevronLeft;
  const NextChevron = dir === 'rtl' ? ChevronLeft : ChevronRight;

  const handlePlusOne = async (question: Question) => {
    const current = questionsRef.current.find((q) => q.id === question.id) ?? question;
    const nextVolume = current.volume + 1;

    /** Re-ranks the current page the way the server serves it (volume desc,
        then id). The touched question climbs to its new seat in real time,
        without another round-trip. */
    const rerank = (vol: number) =>
      setQuestions((prev) => {
        const ranked = prev.map((q) => (q.id === question.id ? { ...q, volume: vol } : q));
        const sorted = [...ranked].sort((a, b) => b.volume - a.volume || a.id.localeCompare(b.id));
        questionsRef.current = sorted;
        return sorted;
      });

    // Optimistic update: increment immediately, then re-rank so the question
    // rises to the seat its new volume earns (reclassement en temps réel).
    rerank(nextVolume);
    setFlashId(question.id);
    window.setTimeout(() => setFlashId((id) => (id === question.id ? null : id)), 550);

    try {
      await patchQuestion(question.id, { volume: nextVolume });
      toastSuccess(t('quick-entry.add-variant'));
      setTodayCount((c) => c + 1);
    } catch {
      // Roll back on failure: the answer falls back to its former seat.
      rerank(current.volume);
      toastError(t('toast.error'));
    }
  };

  const openAnswer = (question: Question) => {
    const qaId = coverage.get(question.id);
    if (!qaId) return;
    // §3.2 arbitrage: one single-row fetch (GET /qa/<id>) when the answer is
    // actually requested, instead of the whole table warmed at boot.
    fetchPublishedQaById(qaId)
      .then((qa) => {
        if (qa) setQaDrawer(qa);
      })
      .catch(() => toastError(t('toast.error')));
  };

  // Configurable shortcut to open the answer of the selected suggestion.
  const openAnswerCombo =
    config.shortcuts.find((s) => s.action === 'open-official-answer')?.keys ?? DEFAULT_OPEN_ANSWER_SHORTCUT;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!matchesShortcut(e, openAnswerCombo)) return;
      const item = pageItems[selectedIndex];
      if (!item || !coverage.get(item.id)) return;
      e.preventDefault();
      openAnswer(item);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [openAnswerCombo, pageItems, selectedIndex, coverage, openAnswer]);

  // Prefill from "Signaler cette question à la collecte" (official answers).
  const prefilledRef = useRef(false);
  useEffect(() => {
    if (prefill !== undefined && !prefilledRef.current) {
      prefilledRef.current = true;
      setDrawerOpen(true);
      replaceHash('quick-entry');
    }
  }, [prefill]);

  const onSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (pageItems.length === 0) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIndex((i) => Math.min(pageItems.length - 1, i + 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIndex((i) => Math.max(0, i - 1));
    } else if (e.key === 'Enter') {
      const item = pageItems[selectedIndex];
      if (item) {
        e.preventDefault();
        handlePlusOne(item);
      }
    }
  };

  return (
    <div className="w-full px-6 py-6">
      {/* Context bar */}
      <div className="flex items-center gap-3 mb-4 text-sm text-neutral-500">
        <span className="flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-full bg-primary-500" />
          {lang === 'fr' ? 'Région: Centre' : 'الجهة: الوسط'}
        </span>
        <span className="text-neutral-300">|</span>
        <span>{lang === 'fr' ? 'Agence: Centre' : 'الوكالة: المركز'}</span>
        <span className="text-neutral-300">|</span>
        <span>{lang === 'fr' ? 'Poste: Accueil 3' : 'المكتب: استقبال 3'}</span>
        <div className="flex-1" />
        <span className="flex items-center gap-1.5 text-primary-600 font-medium tnum">
          <Clock size={14} />
          {todayCount} {t('quick-entry.activity-today')}
        </span>
      </div>

      {/* Confidentiality banner */}
      <div className="flex items-start gap-2.5 px-4 py-3 bg-accent-50 border border-accent-200 rounded-lg mb-4">
        <ShieldAlert size={18} className="text-accent-600 flex-shrink-0 mt-0.5" />
        <p className="text-sm text-accent-800">{t('quick-entry.confidentiality')}</p>
      </div>

      {/* Search */}
      <div className="relative mb-4">
        <Search size={20} className="absolute top-1/2 -translate-y-1/2 start-3.5 text-neutral-400 pointer-events-none" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          onKeyDown={onSearchKeyDown}
          placeholder={t('quick-entry.search-placeholder')}
          autoFocus
          className="w-full bg-white border border-neutral-300 rounded-lg text-base text-neutral-800 placeholder:text-neutral-500 ps-11 pe-4 transition-all duration-fast focus:border-primary-500 focus:shadow-[0_0_0_2px_#fff,0_0_0_4px_var(--app-primary-600)] focus:outline-none"
          style={{ height: '52px' }}
        />
      </div>

      {/* Category chips */}
      <div className="flex flex-wrap gap-2 mb-4">
        <Chip
          label={t('common.all')}
          active={activeCategory === null}
          onClick={() => {
            setActiveCategory(null);
            setPage(1);
          }}
        />
        {activeCategories.map((cat) => {
          const Icon = getIcon(cat.icon);
          return (
            <Chip
              key={cat.id}
              label={lang === 'fr' ? cat.labelFr : cat.labelAr}
              active={activeCategory === cat.id}
              onClick={() => {
                setActiveCategory(cat.id === activeCategory ? null : cat.id);
                setPage(1);
              }}
              icon={<Icon size={14} />}
            />
          );
        })}
      </div>

      {/* New question button */}
      <Button
        variant="primary"
        size="lg"
        icon={<Plus size={20} />}
        fullWidth
        onClick={() => setDrawerOpen(true)}
        className="mb-4"
      >
        {t('quick-entry.new-question')}
      </Button>

      {/* Suggestions list */}
      <div className="space-y-2">
        <p className="text-sm font-medium text-neutral-500 mb-2">
          {t('quick-entry.suggestions')}
          <span className="text-neutral-400 ms-1.5 tnum" role="status" aria-live="polite">
            {total > 0 ? `(${total})` : ''}
          </span>
        </p>

        {loading && (
          <div className="space-y-2">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-16 rounded-lg app-skeleton" />
            ))}
          </div>
        )}

        {!loading && total === 0 && (
          <div className="text-center py-8 text-neutral-400 text-sm">
            {t('quick-entry.no-suggestions')}
          </div>
        )}

        {!loading &&
          pageItems.map((question, idx) => {
            const cat = config.categories.find((c) => c.id === question.category);
            const status = config.statuses.find((s) => s.id === question.status);
            const Icon = cat ? getIcon(cat.icon) : null;
            const isFlash = flashId === question.id;
            const isSelected = idx === selectedIndex;
            const official = coverage.get(question.id) ?? null;
            const hasAr = !!question.formulation_ar;
            const hasDarija = !!question.formulation_darija;
            const darijaRtl = question.formulation_darija != null && /[\u0600-\u06ff]/.test(question.formulation_darija);
            return (
              <div
                key={question.id}
                role="button"
                tabIndex={0}
                onClick={() => handlePlusOne(question)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    handlePlusOne(question);
                  }
                }}
                title={t('quick-entry.plus-one-hint')}
                aria-label={`${question.label} +1`}
                className={[
                  'group w-full flex items-center gap-3 bg-white border rounded-lg px-4 py-3 text-start transition-all duration-fast cursor-pointer',
                  isFlash
                    ? 'border-primary-400 bg-primary-50 shadow-sm'
                    : isSelected
                    ? 'border-primary-300 ring-1 ring-primary-200'
                    : 'border-neutral-200 hover:border-primary-300 hover:shadow-sm',
                ].join(' ')}
              >
                <span className="text-xs font-medium text-neutral-400 tnum w-5 text-center flex-shrink-0">
                  {(currentPage - 1) * PAGE_SIZE + idx + 1}
                </span>
                <div className="flex-1 min-w-0">
                  {/* FR first (stable target for automation + capture), then
                      AR / complementary variants — each line only when it exists. */}
                  <p className="text-sm text-neutral-800 truncate">{question.label}</p>
                  {(hasAr || hasDarija) && (
                    <div className="mt-0.5 space-y-0.5">
                      {/* RTL lines sit in a block wrapper so the box hugs the
                          label stack (LTR page); inside, the paragraph keeps
                          its true RTL direction (correct bidi, ellipsis at the
                          RTL end when truncated). */}
                      {hasAr && (
                        <div>
                          <p
                            dir="rtl"
                            title={question.formulation_ar ?? undefined}
                            className="inline-block max-w-full text-xs text-neutral-600 truncate"
                          >
                            {question.formulation_ar}
                          </p>
                        </div>
                      )}
                      {hasDarija &&
                        (darijaRtl ? (
                          <div>
                            <p
                              dir="rtl"
                              title={question.formulation_darija ?? undefined}
                              className="inline-block max-w-full text-xs italic text-neutral-500 truncate"
                            >
                              {question.formulation_darija}
                            </p>
                          </div>
                        ) : (
                          <p
                            dir="ltr"
                            title={question.formulation_darija ?? undefined}
                            className="text-xs italic text-neutral-500 truncate"
                          >
                            {question.formulation_darija}
                          </p>
                        ))}
                    </div>
                  )}
                  <div className="flex items-center gap-2 mt-1 flex-wrap">
                    {cat && (
                      <Badge color={cat.color} icon={Icon && <Icon size={12} />}>
                        {lang === 'fr' ? cat.labelFr : cat.labelAr}
                      </Badge>
                    )}
                    {status && (
                      <Badge color={status.color}>{lang === 'fr' ? status.labelFr : status.labelAr}</Badge>
                    )}
                    {official && (
                      <Badge color="success" icon={<BookOpen size={12} />}>
                        {t('quick-entry.official-available')}
                      </Badge>
                    )}
                  </div>
                </div>

                {official && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      openAnswer(question);
                    }}
                    className="flex-shrink-0 inline-flex items-center gap-1 min-h-[48px] px-3 rounded-md border border-secondary-200 bg-secondary-50 text-secondary-700 text-sm font-medium hover:bg-secondary-100 transition-colors duration-fast focus:outline-none focus:shadow-[0_0_0_2px_#fff,0_0_0_4px_var(--app-secondary-600)]"
                  >
                    <BookOpen size={15} />
                    <span className="hidden sm:inline">{t('quick-entry.view-answer')}</span>
                  </button>
                )}

                {/* Occurrence count — increments on click */}
                <span
                  className={[
                    'flex-shrink-0 inline-flex items-center justify-center min-w-[2.75rem] h-8 px-2 rounded-md border text-sm font-semibold tnum transition-all duration-fast',
                    isFlash
                      ? 'bg-primary-600 text-white border-primary-600 scale-110'
                      : 'bg-neutral-50 text-neutral-700 border-neutral-200',
                  ].join(' ')}
                >
                  {question.volume}
                  <span className="ms-1 text-xs font-normal opacity-60">×</span>
                </span>

                {/* +1 affordance */}
                <span
                  className={[
                    'flex-shrink-0 inline-flex items-center gap-1 h-8 px-2.5 rounded-full border text-sm font-semibold transition-colors duration-fast',
                    isFlash
                      ? 'bg-primary-600 text-white border-primary-600'
                      : 'bg-white text-primary-600 border-primary-200 group-hover:bg-primary-600 group-hover:text-white group-hover:border-primary-600',
                  ].join(' ')}
                >
                  <Plus size={15} />
                  1
                </span>
              </div>
            );
          })}

        {!loading && totalPages > 1 && (
          <div className="flex flex-wrap items-center justify-between gap-3 pt-3 mt-1 border-t border-neutral-200">
            <span className="text-xs text-neutral-500 tnum">
              {rangeStart}–{rangeEnd} / {total}
            </span>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setPage(Math.max(1, currentPage - 1))}
                disabled={currentPage === 1}
                aria-label={t('common.previous')}
                className="inline-flex items-center justify-center w-8 h-8 rounded-md border border-neutral-200 text-neutral-600 hover:bg-neutral-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
              >
                <PrevChevron size={16} />
              </button>

              {pageWindow(currentPage, totalPages).map((item, i) =>
                item === '…' ? (
                  <span key={`gap-${i}`} className="px-1.5 text-sm text-neutral-400">
                    …
                  </span>
                ) : (
                  <button
                    key={item}
                    type="button"
                    onClick={() => setPage(item)}
                    aria-current={item === currentPage ? 'page' : undefined}
                    className={[
                      'inline-flex items-center justify-center min-w-[2rem] h-8 px-2 rounded-md border text-sm font-medium tnum transition-colors',
                      item === currentPage
                        ? 'bg-primary-600 text-white border-primary-600'
                        : 'bg-white text-neutral-600 border-neutral-200 hover:bg-neutral-50 hover:border-neutral-300',
                    ].join(' ')}
                  >
                    {item}
                  </button>
                )
              )}

              <button
                type="button"
                onClick={() => setPage(Math.min(totalPages, currentPage + 1))}
                disabled={currentPage === totalPages}
                aria-label={t('common.next')}
                className="inline-flex items-center justify-center w-8 h-8 rounded-md border border-neutral-200 text-neutral-600 hover:bg-neutral-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
              >
                <NextChevron size={16} />
              </button>
            </div>
          </div>
        )}
      </div>

      <NewQuestionDrawer
        open={drawerOpen}
        initialLabel={prefill}
        onClose={() => setDrawerOpen(false)}
        onSaved={() => {
          // Re-read the page and today's counter from the server (the create
          // invalidated the cache), instead of patching the list by hand.
          setReloadKey((k) => k + 1);
          setDrawerOpen(false);
        }}
      />

      {/* Official answer preview — keeps the agent on the capture screen. */}
      <QaDetailDrawer open={qaDrawer !== null} qa={qaDrawer} onClose={() => setQaDrawer(null)} />
    </div>
  );
}

function NewQuestionDrawer({
  open,
  initialLabel,
  onClose,
  onSaved,
}: {
  open: boolean;
  initialLabel?: string;
  onClose: () => void;
  onSaved: () => void;
}) {
  const { t, lang } = useI18n();
  const { config } = useConfig();
  const [formData, setFormData] = useState<Record<string, string>>({});
  const [dlpWarning, setDlpWarning] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const prefillApplied = useRef(false);

  const fields = config.quickEntryFields.filter((f) => f.visible).sort((a, b) => a.order - b.order);
  const categoryOptions = config.categories
    .filter((c) => c.active)
    .map((c) => ({ value: c.id, label: lang === 'fr' ? c.labelFr : c.labelAr }));

  // Apply the prefill once (from the "report to collection" flow).
  useEffect(() => {
    if (!open || prefillApplied.current || initialLabel === undefined) return;
    prefillApplied.current = true;
    const dlp = checkDlp(initialLabel, config.dlpRules);
    setFormData((prev) => ({ ...prev, label: dlp.blocked.length > 0 ? '' : initialLabel }));
  }, [open, initialLabel, config.dlpRules]);

  // Frequently used labels: from config, with a built-in fallback list.
  const selectedCategory = formData['category'] || '';
  const labelPool =
    config.labelSuggestions && config.labelSuggestions.length > 0
      ? config.labelSuggestions
      : defaultLabelSuggestions;
  const suggestions = (() => {
    const active = labelPool.filter((s) => s.active !== false);
    const scoped = selectedCategory ? active.filter((s) => s.category === selectedCategory) : active;
    return scoped.length > 0 ? scoped : active;
  })();

  const resetForm = () => {
    setFormData({});
    setDlpWarning([]);
  };

  const handleFieldChange = (fieldId: string, value: string) => {
    setFormData((prev) => ({ ...prev, [fieldId]: value }));

    // DLP check on text fields
    const dlpResult = checkDlp(value, config.dlpRules);
    if (dlpResult.blocked.length > 0) {
      toastError(t('toast.dlp-blocked'));
      setFormData((prev) => ({ ...prev, [fieldId]: '' }));
      return;
    }
    setDlpWarning(dlpResult.warnings);
  };

  // Fill the label (and category) from a suggestion tag.
  const applySuggestion = (suggestion: LabelSuggestion) => {
    setFormData((prev) => ({
      ...prev,
      label: lang === 'fr' ? suggestion.labelFr : suggestion.labelAr,
      ...(suggestion.category ? { category: suggestion.category } : {}),
    }));
    setDlpWarning([]);
  };

  const handleSave = async () => {
    const label = formData['label']?.trim();
    if (!label) {
      toastError(lang === 'fr' ? 'Le libellé est obligatoire' : 'الصياغة إلزامية');
      return;
    }

    const category = formData['category'] || null;

    // Final DLP check on all text
    const allText = Object.values(formData).join(' ');
    const finalCheck = checkDlp(allText, config.dlpRules);
    if (finalCheck.blocked.length > 0) {
      toastError(t('toast.dlp-blocked'));
      return;
    }

    setSaving(true);
    try {
      await createQuestion({
        label,
        category,
        formulation_fr: formData['formulationFr'] || null,
        formulation_ar: formData['formulationAr'] || null,
        formulation_darija: formData['formulationDarija'] || null,
        guichet_response: formData['guichetResponse'] || null,
        volume: 1,
        status: 'NEW',
        agent_name: 'Agent',
        wilaya: 'Région Centre',
        agency: 'Agence Centre',
      });
      toastSuccess(t('toast.saved'));
      resetForm();
      onSaved();
    } catch {
      toastError(t('toast.error'));
    }
    setSaving(false);
  };

  return (
    <Drawer
      open={open}
      onClose={() => {
        resetForm();
        onClose();
      }}
      title={t('quick-entry.new-question')}
      width="500px"
      footer={
        <>
          <Button variant="ghost" onClick={() => { resetForm(); onClose(); }}>
            {t('common.cancel')}
          </Button>
          <Button variant="primary" onClick={handleSave} disabled={saving}>
            {t('common.save')}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        {dlpWarning.length > 0 && (
          <div className="flex items-start gap-2 px-3 py-2 bg-accent-50 border border-accent-200 rounded-md">
            <AlertTriangle size={16} className="text-accent-600 flex-shrink-0 mt-0.5" />
            <p className="text-sm text-accent-800">
              {t('toast.dlp-warned')}: {dlpWarning.join(', ')}
            </p>
          </div>
        )}

        {suggestions.length > 0 && (
          <div className="rounded-lg border border-neutral-200 bg-[color-mix(in_srgb,var(--app-neutral-50)_70%,transparent)] p-3">
            <div className="flex items-center justify-between gap-2 mb-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-neutral-500">
                <Tags size={14} className="text-neutral-400" />
                {t('quick-entry.suggested-labels')}
              </span>
              <span className="hidden sm:inline text-[11px] text-neutral-400">
                {t('quick-entry.suggested-labels-hint')}
              </span>
            </div>
            <div className="flex flex-wrap gap-1.5 max-h-36 overflow-y-auto pe-1">
              {suggestions.map((suggestion) => {
                const text = lang === 'fr' ? suggestion.labelFr : suggestion.labelAr;
                const isActive = formData['label'] === text;
                return (
                  <button
                    key={suggestion.id}
                    type="button"
                    onClick={() => applySuggestion(suggestion)}
                    className={[
                      'inline-flex items-center px-2.5 py-1 rounded-full border text-xs font-medium transition-colors duration-fast',
                      isActive
                        ? 'bg-primary-600 text-white border-primary-600'
                        : 'bg-white text-neutral-600 border-neutral-200 hover:border-primary-300 hover:bg-primary-50 hover:text-primary-700',
                    ].join(' ')}
                  >
                    {text}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {fields.map((field) => {
          const label = lang === 'fr' ? field.labelFr : field.labelAr;
          const placeholder = lang === 'fr' ? field.placeholderFr : field.placeholderAr;
          const help = lang === 'fr' ? field.helpFr : field.helpAr;

          if (field.type === 'select') {
            return (
              <Select
                key={field.id}
                label={label}
                required={field.required}
                hint={help}
                value={formData[field.id] || ''}
                onChange={(e) => handleFieldChange(field.id, e.target.value)}
                options={[{ value: '', label: '—' }, ...categoryOptions]}
              />
            );
          }

          if (field.type === 'textarea') {
            return (
              <Textarea
                key={field.id}
                label={label}
                required={field.required}
                hint={help}
                placeholder={placeholder}
                value={formData[field.id] || ''}
                onChange={(e) => handleFieldChange(field.id, e.target.value)}
                rows={4}
              />
            );
          }

          return (
            <Input
              key={field.id}
              label={label}
              required={field.required}
              hint={help}
              placeholder={placeholder}
              value={formData[field.id] || ''}
              onChange={(e) => handleFieldChange(field.id, e.target.value)}
            />
          );
        })}
      </div>
    </Drawer>
  );
}
