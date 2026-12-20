import {
  Zap,
  ClipboardList,
  BarChart3,
  LayoutDashboard,
  Workflow,
  ShieldCheck,
  Upload,
  Settings,
  Keyboard,
  BookOpen,
  Bot,
  PanelLeftClose,
  PanelLeftOpen,
  X,
  LogOut,
} from 'lucide-react';
import { useCallback, useState, type ReactNode } from 'react';
import { useI18n } from '@/config/I18nProvider';
import { type TranslationKey } from '@/config/i18n';
import { useAuth } from '@/config/AuthProvider';
import { prefetchRoute } from '@/lib/routes';

interface SidebarProps {
  currentRoute: string;
  onNavigate: (route: string) => void;
  open: boolean;
  onClose: () => void;
}

/* Icon library refresh: the pipeline is a processing flow, so `Workflow`
   replaced the git-vocabulary `GitBranch` (see the journal). */
const iconMap: Record<string, ReactNode> = {
  'quick-entry': <Zap size={18} />,
  chatbot: <Bot size={18} />,
  'official-answers': <BookOpen size={18} />,
  'my-entries': <ClipboardList size={18} />,
  'ranking': <BarChart3 size={18} />,
  'dashboard': <LayoutDashboard size={18} />,
  'pipeline': <Workflow size={18} />,
  'data-quality': <ShieldCheck size={18} />,
  'import': <Upload size={18} />,
  'admin': <Settings size={18} />,
  'shortcuts': <Keyboard size={18} />,
};

/* Collapsed desktop rail: persisted so a returning agent finds their layout. */
const SIDEBAR_COLLAPSE_KEY = 'cnas-sidebar-collapsed';

function readCollapsed(): boolean {
  try {
    return localStorage.getItem(SIDEBAR_COLLAPSE_KEY) === '1';
  } catch {
    /* private mode / storage disabled: expanded */
    return false;
  }
}

export function Sidebar({ currentRoute, onNavigate, open, onClose }: SidebarProps) {
  const { lang, t, dir } = useI18n();
  const { user, role, hasAccess, logout } = useAuth();
  const [collapsed, setCollapsed] = useState<boolean>(readCollapsed);

  const toggleCollapsed = useCallback(() => {
    setCollapsed((value) => {
      const next = !value;
      try {
        localStorage.setItem(SIDEBAR_COLLAPSE_KEY, next ? '1' : '0');
      } catch {
        /* storage disabled: the choice lives for the session only */
      }
      return next;
    });
  }, []);

  const groups = [
    {
      id: 'agent',
      labelFr: 'Agent',
      labelAr: 'الموظف',
      items: ['quick-entry', 'chatbot', 'official-answers', 'my-entries'],
    },
    {
      id: 'analyse',
      labelFr: 'Analyse',
      labelAr: 'التحليل',
      items: ['ranking', 'pipeline', 'dashboard', 'data-quality'],
    },
    {
      id: 'tools',
      labelFr: 'Outils',
      labelAr: 'أدوات',
      items: ['import', 'admin', 'shortcuts'],
    },
  ];

  // Only keep routes the current role can access; drop empty groups.
  const visibleGroups = groups
    .map((g) => ({ ...g, items: g.items.filter((id) => hasAccess(id)) }))
    .filter((g) => g.items.length > 0);

  const closeIcon = <X size={18} />;
  const isRtl = dir === 'rtl';

  return (
    <>
      {open && (
        <div
          className="fixed inset-0 bg-[color-mix(in_srgb,var(--cnas-neutral-900)_30%,transparent)] z-20 lg:hidden cnas-animate-fade-in"
          onClick={onClose}
        />
      )}
      <aside
        className={[
          'fixed lg:sticky top-0 z-20 h-screen bg-white border-neutral-200 flex flex-col flex-shrink-0',
          isRtl ? 'border-s' : 'border-e',
          'transition-[width,transform] duration-normal lg:translate-x-0',
          open ? 'translate-x-0' : isRtl ? 'translate-x-full' : '-translate-x-full',
          /* Largeurs exclusives (jamais lg:w-64 ET lg:w-16 en même temps :
             dans la feuille générée, w-64 l'emporterait sur w-16 et le rail
             resterait large) — le repli ne concerne que le desktop. */
          'w-60',
          collapsed ? 'lg:w-16' : 'lg:w-64',
          'lg:overflow-hidden',
        ]
          .filter(Boolean)
          .join(' ')}
      >
        <div className="flex items-center justify-between px-4 h-[49px] border-b border-neutral-200 lg:hidden">
          <span className="text-sm font-semibold text-neutral-700">Menu</span>
          <button onClick={onClose} className="p-1 text-neutral-500 hover:bg-neutral-100 rounded-md">
            {closeIcon}
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto py-3 px-2">
          {visibleGroups.map((group, index) => (
            <div key={group.id}>
              {/* Rail replié : un séparateur ENTRE les groupes seulement
                  (pas de trait avant le premier). */}
              {collapsed && index > 0 && (
                <div className="hidden lg:block mx-3 my-2 h-px bg-neutral-200" />
              )}
              <p
                className={[
                  'px-3 mb-1 text-[11px] font-semibold text-neutral-400 uppercase tracking-wider select-none',
                  index > 0 ? 'mt-4' : 'mt-2',
                  collapsed && 'lg:hidden',
                ]
                  .filter(Boolean)
                  .join(' ')}
              >
                {lang === 'fr' ? group.labelFr : group.labelAr}
              </p>
              {group.items.map((id) => (
                <NavItem
                  key={id}
                  id={id}
                  label={t(`nav.${id}` as TranslationKey)}
                  icon={iconMap[id]}
                  active={currentRoute === id}
                  collapsed={collapsed}
                  onClick={() => {
                    onNavigate(id);
                    onClose();
                  }}
                />
              ))}
            </div>
          ))}
        </nav>

        {/* Collapse rail (desktop only) */}
        <div className={collapsed ? 'hidden lg:block px-2 pb-1' : 'hidden lg:block px-3 pb-1'}>
          <button
            onClick={toggleCollapsed}
            aria-expanded={!collapsed}
            aria-label={t('nav.collapse')}
            title={t('nav.collapse')}
            className={[
              'w-full flex items-center rounded-lg text-sm font-medium text-neutral-500 outline-none',
              'transition-colors duration-fast focus-visible:ring-2 focus-visible:ring-primary-500 focus-visible:ring-offset-1',
              'hover:text-neutral-800 hover:bg-[color-mix(in_srgb,var(--cnas-neutral-100)_60%,transparent)]',
              collapsed ? 'justify-center py-2.5' : 'gap-2.5 px-3 py-2',
            ].join(' ')}
          >
            <span className="text-neutral-400 rtl:rotate-180">
              {collapsed ? <PanelLeftOpen size={16} /> : <PanelLeftClose size={16} />}
            </span>
            {!collapsed && <span className="truncate">{t('nav.collapse')}</span>}
          </button>
        </div>

        {/* Current user */}
        <div className={collapsed ? 'border-t border-neutral-200 p-2' : 'border-t border-neutral-200 p-3'}>
          <div
            className={[
              'flex items-center gap-2.5 rounded-lg px-2 py-2',
              collapsed && 'lg:flex-col lg:gap-1.5 lg:px-0',
            ]
              .filter(Boolean)
              .join(' ')}
          >
            <div
              className={[
                'w-9 h-9 rounded-full flex items-center justify-center text-xs font-semibold text-white flex-shrink-0 bg-gradient-to-br',
                user?.role === 'agent'
                  ? 'from-secondary-600 to-secondary-800'
                  : user?.role === 'supervisor'
                  ? 'from-accent-500 to-accent-700'
                  : 'from-primary-600 to-primary-800',
              ].join(' ')}
            >
              {user?.initials}
            </div>
            <div className={collapsed ? 'flex-1 min-w-0 lg:hidden' : 'flex-1 min-w-0'}>
              <p className="text-sm font-semibold text-neutral-800 truncate leading-tight">{user?.name}</p>
              <p className="text-xs text-neutral-500 truncate">{role && (lang === 'fr' ? role.labelFr : role.labelAr)}</p>
            </div>
            <button
              onClick={logout}
              title={t('auth.logout')}
              aria-label={t('auth.logout')}
              className="p-1.5 rounded-md text-neutral-400 hover:text-error-600 hover:bg-[color-mix(in_srgb,var(--cnas-error-50)_80%,transparent)] transition-colors duration-fast flex-shrink-0 outline-none focus-visible:ring-2 focus-visible:ring-error-500 focus-visible:ring-offset-1"
            >
              <LogOut size={16} />
            </button>
          </div>
        </div>
      </aside>
    </>
  );
}

function NavItem({
  id,
  label,
  icon,
  active,
  collapsed,
  onClick,
}: {
  id: string;
  label: string;
  icon: ReactNode;
  active: boolean;
  collapsed: boolean;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      // Intent prefetch: start downloading the screen's code before the click
      // (hover on desktop, keyboard focus via Tab). Deduped with idle warm-up.
      onMouseEnter={() => prefetchRoute(id)}
      onFocus={() => prefetchRoute(id)}
      aria-current={active ? 'page' : undefined}
      title={collapsed ? label : undefined}
      className={[
        'group relative w-full flex items-center gap-2.5 px-3 py-2 rounded-lg',
        'text-sm font-medium transition-colors duration-fast outline-none',
        'focus-visible:ring-2 focus-visible:ring-primary-500 focus-visible:ring-offset-1',
        collapsed && 'lg:justify-center lg:gap-0 lg:py-2.5',
        active
          ? 'text-primary-800 bg-[color-mix(in_srgb,var(--cnas-primary-50)_65%,transparent)]'
          : 'text-neutral-600 hover:text-neutral-900 hover:bg-[color-mix(in_srgb,var(--cnas-neutral-100)_60%,transparent)]',
      ]
        .filter(Boolean)
        .join(' ')}
    >
      {/* Active indicator: 3px gradient rail on the start edge (RTL-safe). */}
      {active && (
        <span className="absolute inset-y-1.5 start-0 w-[3px] rounded-e-full bg-gradient-to-b from-primary-500 to-primary-700" />
      )}
      <span
        className={[
          'flex-shrink-0 transition-colors duration-fast',
          active ? 'text-primary-600' : 'text-neutral-400 group-hover:text-neutral-700',
        ].join(' ')}
      >
        {icon}
      </span>
      <span className={collapsed ? 'truncate lg:hidden' : 'truncate'}>{label}</span>
    </button>
  );
}
