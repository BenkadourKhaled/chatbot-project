import { useMemo, useState } from 'react';
import {
  Copy, Printer, Link2, Flag, Pencil, FileText, Scale, ExternalLink,
  ChevronDown, ChevronRight, Building2, CalendarDays, Languages, AlertTriangle, X,
} from 'lucide-react';
import { useI18n } from '@/config/I18nProvider';
import { useConfig } from '@/config/ConfigProvider';
import { useAuth } from '@/config/AuthProvider';
import { Drawer } from '@/design/Drawer';
import { Button } from '@/design/Button';
import { Badge } from '@/design/Badge';
import { RichText } from '@/design/RichText';
import { HighlightedText } from '@/design/HighlightedText';
import { EmptyState } from '@/design/EmptyState';
import { toastSuccess, toastError } from '@/design/Toast';
import { copyText, isSafeHttpUrl } from '@/lib/safe';
import { formatDate } from '@/lib/format';
import { openQaEdit, openRankingSearch } from '@/lib/nav';
import { ReportDialog } from './ReportDialog';
import type { QaPublished } from '@/lib/qa';

interface QaDetailDrawerProps {
  open: boolean;
  qa: QaPublished | null;
  loading?: boolean;
  notFound?: boolean;
  /** Active search tokens, for accessible highlighting. */
  highlight?: string[];
  onClose: () => void;
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (c) =>
    c === '&' ? '&amp;' : c === '<' ? '&lt;' : c === '>' ? '&gt;' : c === '"' ? '&quot;' : '&#39;'
  );
}

export function QaDetailDrawer({ open, qa, loading, notFound, highlight = [], onClose }: QaDetailDrawerProps) {
  const { t, lang, dir } = useI18n();
  const { config } = useConfig();
  const { user } = useAuth();
  const [reportOpen, setReportOpen] = useState(false);
  const [variantsOpen, setVariantsOpen] = useState(false);
  const [showAr, setShowAr] = useState(false);

  const category = useMemo(
    () => (qa?.categoryId ? config.categories.find((c) => c.id === qa.categoryId) ?? null : null),
    [qa, config.categories]
  );
  const fields = config.publishedAnswers.detailFields;
  const isEditor = user?.role === 'supervisor' || user?.role === 'admin';

  const hasAr = !!(qa?.questionAr && qa.questionAr.trim());
  const shownQuestion = showAr && hasAr ? qa!.questionAr! : qa?.questionFr ?? '';
  const shownDir: 'ltr' | 'rtl' = showAr && hasAr ? 'rtl' : 'ltr';

  const handleCopyAnswer = async () => {
    if (!qa) return;
    const parts = [qa.questionFr];
    if (qa.answerFr) parts.push('', qa.answerFr);
    if (qa.legalReference) parts.push('', `${t('qa.legal-ref')}: ${qa.legalReference}`);
    if (qa.teleserviceUrl) parts.push(`${t('qa.teleservice')}: ${qa.teleserviceUrl}`);
    const ok = await copyText(parts.join('\n'));
    if (ok) toastSuccess(t('qa.answer-copied'));
    else toastError(t('qa.copy-failed'));
  };

  const handleCopyLink = async () => {
    if (!qa) return;
    const url = `${window.location.origin}${window.location.pathname}#official-answers?id=${encodeURIComponent(qa.id)}`;
    const ok = await copyText(url);
    if (ok) toastSuccess(t('qa.link-copied'));
    else toastError(t('qa.copy-failed'));
  };

  const handlePrint = () => {
    if (!qa) return;
    const rows: string[] = [];
    rows.push(`<h1>${escapeHtml(shownQuestion)}</h1>`);
    if (qa.answerFr) {
      rows.push(`<h2>${escapeHtml(t('qa.answer'))}</h2>`);
      rows.push(`<p>${escapeHtml(qa.answerFr).replace(/\n/g, '<br/>')}</p>`);
    }
    if (fields.legalReference && qa.legalReference) {
      rows.push(`<p class="meta"><strong>${escapeHtml(t('qa.legal-ref'))}:</strong> ${escapeHtml(qa.legalReference)}</p>`);
    }
    if (fields.teleservice && qa.teleserviceUrl && isSafeHttpUrl(qa.teleserviceUrl)) {
      rows.push(`<p class="meta"><strong>${escapeHtml(t('qa.teleservice'))}:</strong> ${escapeHtml(qa.teleserviceUrl)}</p>`);
    }
    if (category) {
      rows.push(
        `<p class="meta"><strong>${escapeHtml(t('qa.category'))}:</strong> ${escapeHtml(
          lang === 'fr' ? category.labelFr : category.labelAr
        )}</p>`
      );
    }
    const html = `<!doctype html><html dir="${lang === 'ar' ? 'rtl' : 'ltr'}"><head><meta charset="utf-8"/>
<title>${escapeHtml(t('qa.share-title'))}</title>
<style>
  body{font-family:'Cairo',system-ui,-apple-system,'Segoe UI',sans-serif;color:#1f2937;margin:40px;line-height:1.6}
  h1{font-size:20px;margin:0 0 16px}
  h2{font-size:14px;text-transform:uppercase;letter-spacing:.03em;color:#6b7280;margin:20px 0 6px}
  p{margin:0 0 10px}
  .meta{font-size:12px;color:#4b5563}
  ${lang === 'ar' ? 'body{font-size:15px;line-height:1.9}' : ''}
</style></head><body>${rows.join('')}
<hr style="margin-top:32px;border:none;border-top:1px solid #e5e7eb"/>
<p class="meta">${escapeHtml(t('official-answers.official-badge'))} · ${escapeHtml(t('app.brand'))}</p>
</body></html>`;
    const w = window.open('', '_blank', 'width=820,height=900');
    if (!w) {
      toastError(t('toast.error'));
      return;
    }
    w.document.write(html);
    w.document.close();
    w.focus();
    w.print();
  };

  return (
    <>
      <Drawer
        open={open}
        onClose={onClose}
        side={dir === 'rtl' ? 'left' : 'right'}
        width="560px"
        footer={
          qa ? (
            <div className="flex flex-wrap items-center gap-2 w-full">
              <Button variant="outline" size="sm" icon={<Copy size={14} />} onClick={handleCopyAnswer}>
                {t('qa.copy-answer')}
              </Button>
              <Button variant="outline" size="sm" icon={<Link2 size={14} />} onClick={handleCopyLink}>
                {t('qa.copy-link')}
              </Button>
              <Button variant="outline" size="sm" icon={<Printer size={14} />} onClick={handlePrint}>
                {t('qa.print')}
              </Button>
              <div className="flex-1" />
              {isEditor && (
                <Button variant="primary" size="sm" icon={<Pencil size={14} />} onClick={() => openQaEdit(qa.id)}>
                  {t('qa.edit')}
                </Button>
              )}
              <Button variant="ghost" size="sm" icon={<Flag size={14} />} onClick={() => setReportOpen(true)}>
                {t('qa.report')}
              </Button>
            </div>
          ) : undefined
        }
      >
        <div className="flex items-center justify-between gap-2 mb-4">
          <Badge color="primary">{t('official-answers.official-badge')}</Badge>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('common.close')}
            className="p-1.5 rounded-md text-neutral-500 hover:bg-neutral-100 hover:text-neutral-700 transition-colors"
          >
            <X size={18} />
          </button>
        </div>

        {loading && (
          <div className="space-y-3">
            <div className="h-6 w-40 rounded app-skeleton" />
            <div className="h-20 rounded app-skeleton" />
            <div className="h-40 rounded app-skeleton" />
          </div>
        )}

        {!loading && notFound && (
          <EmptyState
            icon={<AlertTriangle size={28} />}
            title={t('qa.not-found-title')}
            description={t('qa.not-found-desc')}
            action={
              <Button variant="outline" onClick={onClose}>
                {t('qa.back-to-list')}
              </Button>
            }
          />
        )}

        {!loading && qa && (
          <div className="space-y-5">
            {/* Reference question */}
            <section>
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <h3 className="text-xs font-semibold text-neutral-500 uppercase">
                  {showAr ? t('qa.question-ar') : t('qa.question-fr')}
                </h3>
                {hasAr && (
                  <button
                    type="button"
                    onClick={() => setShowAr((v) => !v)}
                    className="inline-flex items-center gap-1 text-xs font-medium text-secondary-600 hover:text-secondary-800"
                  >
                    <Languages size={13} />
                    {showAr ? t('qa.view-fr') : t('qa.view-ar')}
                  </button>
                )}
              </div>
              <p className="text-base font-medium text-neutral-800" dir={shownDir}>
                <HighlightedText text={shownQuestion} tokens={highlight} />
              </p>
            </section>

            {/* Official answer */}
            {qa.answerFr && (
              <section>
                <h3 className="text-xs font-semibold text-neutral-500 uppercase mb-1.5">{t('qa.answer')}</h3>
                <div className="bg-neutral-50 border border-neutral-200 rounded-lg p-3 text-sm text-neutral-800">
                  <RichText text={qa.answerFr} />
                </div>
              </section>
            )}

            {/* Variants (collapsible) */}
            {fields.variants && qa.variants.length > 0 && (
              <section>
                <button
                  type="button"
                  onClick={() => setVariantsOpen((v) => !v)}
                  aria-expanded={variantsOpen}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-neutral-500 uppercase hover:text-neutral-700"
                >
                  {variantsOpen ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                  {t('qa.variants')} <span className="tnum">({qa.variants.length})</span>
                </button>
                {variantsOpen && (
                  <ul className="mt-2 space-y-1">
                    {qa.variants.map((v, i) => (
                      <li key={i} className="text-sm text-neutral-700 bg-white border border-neutral-200 rounded-md px-3 py-1.5">
                        {v}
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            )}

            {/* Legal reference */}
            {fields.legalReference && qa.legalReference && (
              <section className="flex items-start gap-2 text-sm">
                <Scale size={16} className="text-neutral-400 flex-shrink-0 mt-0.5" />
                <div>
                  <h3 className="text-xs font-semibold text-neutral-500 uppercase mb-0.5">{t('qa.legal-ref')}</h3>
                  <p className="text-neutral-700">{qa.legalReference}</p>
                </div>
              </section>
            )}

            {/* Teleservice link */}
            {fields.teleservice && qa.teleserviceUrl && isSafeHttpUrl(qa.teleserviceUrl) && (
              <section className="flex items-start gap-2 text-sm">
                <ExternalLink size={16} className="text-neutral-400 flex-shrink-0 mt-0.5" />
                <div>
                  <h3 className="text-xs font-semibold text-neutral-500 uppercase mb-0.5">{t('qa.teleservice')}</h3>
                  <a
                    href={qa.teleserviceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-secondary-600 underline break-all hover:text-secondary-800 inline-flex items-center gap-1"
                  >
                    {t('qa.open-teleservice')}
                    <span className="text-[10px] text-neutral-400">({t('qa.external-link')})</span>
                  </a>
                </div>
              </section>
            )}

            {/* Category + department */}
            {category && (
              <section className="flex flex-wrap items-center gap-2">
                <Badge color={category.color}>{lang === 'fr' ? category.labelFr : category.labelAr}</Badge>
                {fields.department && category.subDirection && (
                  <span className="inline-flex items-center gap-1 text-xs text-neutral-500">
                    <Building2 size={13} />
                    {category.subDirection}
                  </span>
                )}
              </section>
            )}

            {/* Dates */}
            {fields.dates && (
              <section className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-neutral-500">
                <span className="inline-flex items-center gap-1">
                  <CalendarDays size={13} />
                  {t('qa.published-at')}: <span className="tnum">{formatDate(qa.publishedAt, lang)}</span>
                </span>
                <span className="inline-flex items-center gap-1">
                  {t('qa.updated-at')}: <span className="tnum">{formatDate(qa.updatedAt, lang)}</span>
                </span>
              </section>
            )}

            {/* Editor: source / linked questions */}
            {isEditor && (
              <section className="border-t border-neutral-200 pt-3 space-y-2">
                <div className="flex items-center gap-2 text-xs text-neutral-500">
                  <FileText size={13} />
                  {t('qa.linked-questions')}:{' '}
                  <span className="tnum font-medium text-neutral-700">{qa.sourceQuestionIds.length}</span>
                </div>
                <Button variant="ghost" size="sm" onClick={() => openRankingSearch(qa.questionFr)}>
                  {t('qa.source-question')}
                </Button>
              </section>
            )}
          </div>
        )}
      </Drawer>

      <ReportDialog open={reportOpen} qa={qa} onClose={() => setReportOpen(false)} />
    </>
  );
}
