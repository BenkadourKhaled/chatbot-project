import { useState, useEffect, useCallback } from 'react';
import { Tag, Copy, Languages, Eye, Download } from 'lucide-react';
import { useI18n } from '@/config/I18nProvider';
import { useConfig } from '@/config/ConfigProvider';
import { searchQuestions, searchQuestionsFull, patchQuestion } from '@/lib/api/questions';
import type { Question, QuestionSummary } from '@/lib/api/types';
import { exportCsv } from '@/lib/export';
import { Badge } from '@/design/Badge';
import { Button } from '@/design/Button';
import { EmptyState } from '@/design/EmptyState';
import { Pager } from '@/design/Pager';
import { toastSuccess, toastError } from '@/design/Toast';

type IssueType = 'no-category' | 'no-arabic' | 'duplicates' | 'to-review';

const ISSUE_TYPES: IssueType[] = ['no-category', 'no-arabic', 'duplicates', 'to-review'];

/** One page per view; cross-tab redraw costs small size-1 probes only. */
const PAGE_SIZE = 15;
/** Cap of the export walk: 25 pages of 200 (same ceiling as the other screens). */
const EXPORT_SIZE = 200;

export function DataQuality() {
  const { t, lang } = useI18n();
  const { config } = useConfig();
  const [items, setItems] = useState<QuestionSummary[]>([]);
  const [total, setTotal] = useState(0);
  const [counts, setCounts] = useState<Record<IssueType, number>>({
    'no-category': 0,
    'no-arabic': 0,
    duplicates: 0,
    'to-review': 0,
  });
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<IssueType>('no-category');
  const [currentPage, setCurrentPage] = useState(1);
  /** Bumped after a write so the page and the four tab totals refetch. */
  const [reloadKey, setReloadKey] = useState(0);

  /** The active issue page + the four tab totals (server-computed filters). */
  const loadIssues = useCallback(async () => {
    setLoading(true);
    try {
      const pageData = await searchQuestions({
        issue: activeTab, sort: 'created', dir: 'desc', page: currentPage - 1, size: PAGE_SIZE,
      });
      const totals = await Promise.all(
        ISSUE_TYPES.map((issue) => searchQuestions({ issue, sort: 'created', dir: 'desc', page: 0, size: 1 })),
      );
      setItems(pageData.items);
      setTotal(pageData.total);
      setCounts({
        'no-category': totals[0].total,
        'no-arabic': totals[1].total,
        duplicates: totals[2].total,
        'to-review': totals[3].total,
      });
    } catch {
      toastError(t('toast.error'));
    }
    setLoading(false);
  }, [activeTab, currentPage, t]);

  useEffect(() => { void loadIssues(); }, [loadIssues, reloadKey]);

  const switchTab = (id: IssueType) => {
    if (id !== activeTab) {
      setActiveTab(id);
      setCurrentPage(1);
    }
  };

  const handleAssignCategory = async (q: QuestionSummary, category: string) => {
    try {
      await patchQuestion(q.id, { category });
      toastSuccess(t('toast.saved'));
      setReloadKey((k) => k + 1);
    } catch {
      toastError(t('toast.error'));
    }
  };

  const handleIgnore = async (q: QuestionSummary) => {
    try {
      await patchQuestion(q.id, { status: 'IGNORED' });
      toastSuccess(t('toast.saved'));
      setReloadKey((k) => k + 1);
    } catch {
      toastError(t('toast.error'));
    }
  };

  /** Export walks the paged contract under the CURRENT issue filter. */
  const handleExport = useCallback(async () => {
    try {
      /** Full rows (same long text as the screen's captures) up to the walk cap. */
      const all: Question[] = [];
      for (let page = 0; page < 25; page += 1) {
        const rows = await searchQuestionsFull({
          issue: activeTab, sort: 'created', dir: 'desc', page, size: EXPORT_SIZE,
        });
        all.push(...rows.items);
        if (all.length >= rows.total) break;
      }
      const cols = [
        { key: 'label', label: t('common.question') },
        { key: 'category', label: t('common.category') },
        { key: 'volume', label: t('common.volume') },
        { key: 'status', label: t('common.status') },
      ];
      exportCsv(all as unknown as Record<string, unknown>[], cols, 'qualite-donnees.csv');
      toastSuccess(t('export.done'));
    } catch {
      toastError(t('toast.error'));
    }
  }, [activeTab, t]);
  const tabData: { id: IssueType; label: string; icon: React.ReactNode; count: number }[] = [
    { id: 'no-category', label: t('data-quality.no-category'), icon: <Tag size={16} />, count: counts['no-category'] },
    { id: 'no-arabic', label: t('data-quality.no-arabic'), icon: <Languages size={16} />, count: counts['no-arabic'] },
    { id: 'duplicates', label: t('data-quality.duplicates'), icon: <Copy size={16} />, count: counts.duplicates },
    { id: 'to-review', label: t('data-quality.to-review'), icon: <Eye size={16} />, count: counts['to-review'] },
  ];

  return (
    <div className="w-full px-6 py-6 space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-semibold text-neutral-800">{t('data-quality.title')}</h2>
        </div>
        <Button
          variant="ghost"
          size="sm"
          icon={<Download size={16} />}
          onClick={() => { void handleExport(); }}
        >
          {t('export.csv')}
        </Button>
      </div>

      {/* Tab cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {tabData.map((tab) => (
          <button
            key={tab.id}
            onClick={() => switchTab(tab.id)}
            className={[
              'flex items-center gap-3 p-3 rounded-lg border transition-all text-start',
              activeTab === tab.id
                ? 'border-primary-300 bg-primary-50 text-primary-700'
                : 'border-neutral-200 bg-white text-neutral-600 hover:border-neutral-300',
            ].join(' ')}
          >
            <div className={[
              'w-9 h-9 rounded-md flex items-center justify-center flex-shrink-0',
              activeTab === tab.id ? 'bg-primary-100 text-primary-600' : 'bg-neutral-100 text-neutral-400',
            ].join(' ')}>
              {tab.icon}
            </div>
            <div className="min-w-0">
              <p className="text-sm font-medium truncate">{tab.label}</p>
              <p className="text-xs tnum text-neutral-400">{tab.count}</p>
            </div>
          </button>
        ))}
      </div>

      {/* Issues list (current page) */}
      <div className="bg-white border border-neutral-200 rounded-lg overflow-hidden">
        {loading ? (
          <div className="p-4 space-y-2">
            {[1, 2, 3].map((i) => <div key={i} className="h-12 rounded cnas-skeleton" />)}
          </div>
        ) : items.length === 0 ? (
          <EmptyState
            icon={tabData.find((tab) => tab.id === activeTab)!.icon}
            title={lang === 'fr' ? 'Aucun problème détecté' : 'لا مشاكل مكتشفة'}
            description={lang === 'fr' ? 'Toutes les questions sont conformes' : 'جميع الأسئلة مطابقة'}
          />
        ) : (
          <>
            <div className="divide-y divide-neutral-100">
              {items.map((q) => {
                const cat = config.categories.find((c) => c.id === q.category);
                return (
                  <div key={q.id} className="flex items-center gap-3 px-4 py-3 hover:bg-neutral-50 transition-colors">
                    <div className="flex-1 min-w-0">
                      <p className="text-sm text-neutral-800 truncate">{q.label}</p>
                      <div className="flex items-center gap-2 mt-1 flex-wrap">
                        {cat ? (
                          <Badge color={cat.color}>{lang === 'fr' ? cat.labelFr : cat.labelAr}</Badge>
                        ) : (
                          <Badge color="error">{t('data-quality.no-category')}</Badge>
                        )}
                        <span className="text-xs tnum text-neutral-400">×{q.volume}</span>
                      </div>
                    </div>

                    {activeTab === 'no-category' && (
                      <select
                        onChange={(e) => { if (e.target.value) void handleAssignCategory(q, e.target.value); }}
                        defaultValue=""
                        className="text-sm border border-neutral-300 rounded-md px-2 py-1.5 bg-white cursor-pointer"
                      >
                        <option value="" disabled>{t('data-quality.fix')}...</option>
                        {config.categories.filter((c) => c.active).map((c) => (
                          <option key={c.id} value={c.id}>{lang === 'fr' ? c.labelFr : c.labelAr}</option>
                        ))}
                      </select>
                    )}

                    {activeTab === 'duplicates' && (
                      <Button variant="ghost" size="sm" onClick={() => { void handleIgnore(q); }}>
                        {lang === 'fr' ? 'Ignorer' : 'تجاهل'}
                      </Button>
                    )}
                  </div>
                );
              })}
            </div>
            <div className="border-t border-neutral-100 bg-[color-mix(in_srgb,var(--cnas-neutral-50)_50%,transparent)]">
              <Pager page={currentPage} total={total} pageSize={PAGE_SIZE} onChange={setCurrentPage} />
            </div>
          </>
        )}
      </div>
    </div>
  );
}
