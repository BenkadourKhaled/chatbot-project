import { useEffect, useState, useRef } from 'react';
import { Search, ArrowRight, ArrowLeft } from 'lucide-react';
import { useI18n } from '@/config/I18nProvider';

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  onNavigate: (route: string) => void;
  routes: { id: string; labelFr: string; labelAr: string }[];
  onSearch?: (query: string) => void;
}

export function CommandPalette({ open, onClose, onNavigate, routes, onSearch }: CommandPaletteProps) {
  const { lang, t, dir } = useI18n();
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  const arrowIcon = dir === 'rtl' ? <ArrowLeft size={16} /> : <ArrowRight size={16} />;

  const filtered = routes.filter((r) => {
    const label = lang === 'fr' ? r.labelFr : r.labelAr;
    return label.toLowerCase().includes(query.toLowerCase());
  });

  useEffect(() => {
    if (open) {
      setQuery('');
      setSelectedIndex(0);
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSelectedIndex((i) => Math.min(i + 1, filtered.length - 1));
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSelectedIndex((i) => Math.max(i - 1, 0));
      }
      if (e.key === 'Enter') {
        e.preventDefault();
        if (filtered[selectedIndex]) {
          onNavigate(filtered[selectedIndex].id);
          onClose();
        }
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onClose, filtered, selectedIndex, onNavigate]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[70] flex items-start justify-center pt-[15vh] px-4">
      <div className="absolute inset-0 bg-[color-mix(in_srgb,var(--cnas-neutral-900)_30%,transparent)] cnas-animate-fade-in" onClick={onClose} />
      <div className="relative bg-white rounded-lg shadow-lg w-full max-w-lg overflow-hidden cnas-animate-slide-up">
        <div className="flex items-center gap-2 px-4 border-b border-neutral-200">
          <Search size={18} className="text-neutral-400" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setSelectedIndex(0);
              onSearch?.(e.target.value);
            }}
            placeholder={t('common.search')}
            className="flex-1 py-3 text-sm bg-transparent outline-none text-neutral-800 placeholder:text-neutral-400"
          />
        </div>
        <div className="max-h-64 overflow-y-auto py-1">
          {filtered.length === 0 && (
            <p className="px-4 py-3 text-sm text-neutral-400">{t('common.no-results')}</p>
          )}
          {filtered.map((route, i) => (
            <button
              key={route.id}
              onMouseEnter={() => setSelectedIndex(i)}
              onClick={() => {
                onNavigate(route.id);
                onClose();
              }}
              className={[
                'w-full flex items-center justify-between px-4 py-2.5 text-sm transition-colors',
                i === selectedIndex ? 'bg-primary-50 text-primary-700' : 'text-neutral-700 hover:bg-neutral-50',
              ].join(' ')}
            >
              <span>{lang === 'fr' ? route.labelFr : route.labelAr}</span>
              {arrowIcon}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
