import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useI18n } from '@/config/I18nProvider';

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

interface PagerProps {
  /** 1-based current page. */
  page: number;
  /** Total rows on the server. */
  total: number;
  /** Rows per page. */
  pageSize: number;
  /** 1-based page number to open. */
  onChange: (page: number) => void;
}

/**
 * Shared pagination footer of the server-paged list screens. Renders nothing
 * while the result fits one page. Chevron direction follows the layout dir.
 */
export function Pager({ page, total, pageSize, onChange }: PagerProps) {
  const { t, dir } = useI18n();
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  if (totalPages <= 1) return null;

  const rangeStart = (page - 1) * pageSize + 1;
  const rangeEnd = Math.min(page * pageSize, total);
  const PrevChevron = dir === 'rtl' ? ChevronRight : ChevronLeft;
  const NextChevron = dir === 'rtl' ? ChevronLeft : ChevronRight;

  return (
    <div className="flex items-center justify-between px-4 py-2">
      <span className="text-xs text-neutral-500 tnum">
        {rangeStart}–{rangeEnd} / {total}
      </span>

      <div className="flex items-center gap-1">
        <button
          type="button"
          onClick={() => onChange(Math.max(1, page - 1))}
          disabled={page === 1}
          aria-label={t('common.previous')}
          className="inline-flex items-center justify-center w-8 h-8 rounded-md border border-neutral-200 text-neutral-600 hover:bg-neutral-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
        >
          <PrevChevron size={16} />
        </button>

        {pageWindow(page, totalPages).map((item, i) =>
          item === '…' ? (
            <span key={`gap-${i}`} className="px-1.5 text-sm text-neutral-400">
              …
            </span>
          ) : (
            <button
              key={item}
              type="button"
              onClick={() => onChange(item)}
              aria-current={item === page ? 'page' : undefined}
              className={[
                'inline-flex items-center justify-center min-w-[2rem] h-8 px-2 rounded-md border text-sm font-medium tnum transition-colors',
                item === page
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
          onClick={() => onChange(Math.min(totalPages, page + 1))}
          disabled={page === totalPages}
          aria-label={t('common.next')}
          className="inline-flex items-center justify-center w-8 h-8 rounded-md border border-neutral-200 text-neutral-600 hover:bg-neutral-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
        >
          <NextChevron size={16} />
        </button>
      </div>
    </div>
  );
}
