import { useState, useEffect } from 'react';
import {
  Languages,
  Rows3,
  Keyboard,
  ChevronDown,
  Search,
  Menu,
  X,
  Type,
  LogOut,
  Settings,
} from 'lucide-react';
import { useI18n } from '@/config/I18nProvider';
import { useConfig } from '@/config/ConfigProvider';
import { useAuth } from '@/config/AuthProvider';
import { CommandPalette } from '@/design/CommandPalette';
import { Badge } from '@/design/Badge';
import { NotificationBell } from '@/features/notifications/NotificationBell';

interface HeaderProps {
  onNavigate: (route: string) => void;
  currentRoute: string;
  routes: { id: string; labelFr: string; labelAr: string; icon: string }[];
  onToggleSidebar: () => void;
  sidebarOpen: boolean;
}

export function Header({ onNavigate, currentRoute, routes, onToggleSidebar, sidebarOpen }: HeaderProps) {
  const { lang, setLang, t } = useI18n();
  const { config, updateConfig } = useConfig();
  const { user, role, logout, hasAccess } = useAuth();
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [densityOpen, setDensityOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
        e.preventDefault();
        setPaletteOpen(true);
      }
      if ((e.ctrlKey || e.metaKey) && e.key === 'l') {
        e.preventDefault();
        setLang(lang === 'fr' ? 'ar' : 'fr');
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [lang, setLang]);

  const currentLabel = routes.find((r) => r.id === currentRoute);
  const pageTitle = currentLabel ? (lang === 'fr' ? currentLabel.labelFr : currentLabel.labelAr) : '';

  return (
    <>
      <header className="sticky top-0 z-30 bg-white border-b border-neutral-200 px-4 py-2.5 flex items-center gap-3 print:hidden">
        <button
          onClick={onToggleSidebar}
          className="p-1.5 rounded-md text-neutral-600 hover:bg-neutral-100 lg:hidden"
          aria-label="Menu"
        >
          {sidebarOpen ? <X size={20} /> : <Menu size={20} />}
        </button>

        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-md bg-white border border-neutral-200 flex items-center justify-center">
            <img src="/logo.png" alt="Portail" width={24} height={24} className="w-6 h-6" draggable={false} />
          </div>
          <div className="hidden sm:block">
            <p className="text-sm font-semibold text-neutral-800 leading-tight">
              {lang === 'fr' ? config.app.nameFr : config.app.nameAr}
            </p>
          </div>
        </div>

        <div className="hidden md:block w-px h-6 bg-neutral-200" />

        <h1 className="hidden md:block text-sm font-medium text-neutral-500 truncate">{pageTitle}</h1>

        <div className="flex-1" />

        <button
          onClick={() => setPaletteOpen(true)}
          className="flex items-center gap-2 px-3 py-1.5 text-sm text-neutral-500 bg-neutral-50 hover:bg-neutral-100 border border-neutral-200 rounded-md transition-colors"
        >
          <Search size={14} />
          <span className="hidden sm:inline">{t('common.search')}</span>
          <kbd className="hidden sm:inline text-xs bg-white border border-neutral-300 rounded px-1.5 py-0.5 text-neutral-400 font-mono">
            Ctrl+K
          </kbd>
        </button>

        {/* Density selector */}
        <div className="relative">
          <button
            onClick={() => setDensityOpen(!densityOpen)}
            className="flex items-center gap-1.5 px-2 py-1.5 text-sm text-neutral-600 hover:bg-neutral-100 rounded-md transition-colors"
            aria-label={t('header.density')}
          >
            <Rows3 size={16} />
            <ChevronDown size={12} />
          </button>
          {densityOpen && (
            <>
              <div className="fixed inset-0 z-10" onClick={() => setDensityOpen(false)} />
              <div className="absolute end-0 mt-1 bg-white border border-neutral-200 rounded-md shadow-md py-1 z-20 min-w-[160px]">
                {(['compact', 'comfortable', 'tablet'] as const).map((d) => (
                  <button
                    key={d}
                    onClick={() => {
                      updateConfig({ theme: { ...config.theme, density: d } });
                      setDensityOpen(false);
                    }}
                    className={[
                      'w-full text-start px-3 py-1.5 text-sm transition-colors',
                      config.theme.density === d
                        ? 'bg-primary-50 text-primary-700 font-medium'
                        : 'text-neutral-600 hover:bg-neutral-50',
                    ].join(' ')}
                  >
                    {d === 'compact' ? (lang === 'fr' ? 'Compacte' : 'مضغوط') : d === 'comfortable' ? (lang === 'fr' ? 'Confortable' : 'مريح') : (lang === 'fr' ? 'Tablette' : 'لوحي')}
                  </button>
                ))}
                <div className="border-t border-neutral-100 mt-1 pt-1">
                  <p className="px-3 py-1 text-xs text-neutral-400 uppercase font-medium">{t('header.font-size')}</p>
                  {(['sm', 'base', 'lg'] as const).map((fs) => (
                    <button
                      key={fs}
                      onClick={() => {
                        updateConfig({ theme: { ...config.theme, fontSize: fs } });
                        setDensityOpen(false);
                      }}
                      className={[
                        'w-full text-start px-3 py-1.5 text-sm transition-colors flex items-center gap-2',
                        config.theme.fontSize === fs
                          ? 'bg-primary-50 text-primary-700 font-medium'
                          : 'text-neutral-600 hover:bg-neutral-50',
                      ].join(' ')}
                    >
                      <Type size={12} />
                      {fs === 'sm' ? (lang === 'fr' ? 'Petite' : 'صغير') : fs === 'base' ? (lang === 'fr' ? 'Normale' : 'عادي') : (lang === 'fr' ? 'Grande' : 'كبير')}
                    </button>
                  ))}
                </div>
              </div>
            </>
          )}
        </div>

        {/* Language toggle */}
        <button
          onClick={() => setLang(lang === 'fr' ? 'ar' : 'fr')}
          className="flex items-center gap-1.5 px-2 py-1.5 text-sm font-medium text-neutral-600 hover:bg-neutral-100 rounded-md transition-colors"
          aria-label={t('header.language')}
        >
          <Languages size={16} />
          <span>{lang === 'fr' ? 'ع' : 'FR'}</span>
        </button>

        {/* Shortcuts indicator */}
        <button
          onClick={() => onNavigate('shortcuts')}
          className="p-1.5 text-neutral-500 hover:bg-neutral-100 rounded-md transition-colors hidden sm:block"
          aria-label={t('nav.shortcuts')}
        >
          <Keyboard size={18} />
        </button>

        {/* Notifications (bell + centre) */}
        <NotificationBell onNavigate={onNavigate} />

        {/* Current user */}
        <div className="relative hidden sm:block ps-2 border-s border-neutral-200">
          <button
            onClick={() => setUserMenuOpen((o) => !o)}
            className="flex items-center gap-2 rounded-md px-1.5 py-1 hover:bg-neutral-100 transition-colors"
            aria-label={t('auth.my-space')}
          >
            <div
              className={[
                'w-7 h-7 rounded-full text-white flex items-center justify-center text-xs font-semibold bg-gradient-to-br',
                user?.role === 'agent'
                  ? 'from-secondary-600 to-secondary-800'
                  : user?.role === 'supervisor'
                  ? 'from-accent-500 to-accent-700'
                  : 'from-primary-600 to-primary-800',
              ].join(' ')}
            >
              {user?.initials}
            </div>
            <ChevronDown size={13} className="text-neutral-400" />
          </button>

          {userMenuOpen && (
            <>
              <div className="fixed inset-0 z-10" onClick={() => setUserMenuOpen(false)} />
              <div className="absolute end-0 mt-2 w-64 bg-white border border-neutral-200 rounded-lg shadow-lg py-1 z-20 cnas-animate-slide-up">
                <div className="px-3 py-2.5 flex items-start gap-2.5">
                  <div
                    className={[
                      'w-9 h-9 rounded-full text-white flex items-center justify-center text-sm font-semibold flex-shrink-0 bg-gradient-to-br',
                      user?.role === 'agent'
                        ? 'from-secondary-600 to-secondary-800'
                        : user?.role === 'supervisor'
                        ? 'from-accent-500 to-accent-700'
                        : 'from-primary-600 to-primary-800',
                    ].join(' ')}
                  >
                    {user?.initials}
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-neutral-800 truncate">{user?.name}</p>
                    <p className="text-xs text-neutral-500 truncate">{user?.email}</p>
                    {role && (
                      <div className="mt-1.5">
                        <Badge color={role.color}>
                          {lang === 'fr' ? role.labelFr : role.labelAr}
                        </Badge>
                      </div>
                    )}
                  </div>
                </div>

                <div className="border-t border-neutral-100 mt-1 pt-1">
                  {hasAccess('admin') && (
                    <button
                      onClick={() => {
                        onNavigate('admin');
                        setUserMenuOpen(false);
                      }}
                      className="w-full flex items-center gap-2.5 px-3 py-2 text-sm text-neutral-600 hover:bg-neutral-50 transition-colors"
                    >
                      <Settings size={15} className="text-neutral-400" />
                      {t('nav.admin')}
                    </button>
                  )}
                  {hasAccess('shortcuts') && (
                    <button
                      onClick={() => {
                        onNavigate('shortcuts');
                        setUserMenuOpen(false);
                      }}
                      className="w-full flex items-center gap-2.5 px-3 py-2 text-sm text-neutral-600 hover:bg-neutral-50 transition-colors"
                    >
                      <Keyboard size={15} className="text-neutral-400" />
                      {t('nav.shortcuts')}
                    </button>
                  )}
                </div>

                <div className="border-t border-neutral-100 mt-1 pt-1">
                  <button
                    onClick={() => {
                      setUserMenuOpen(false);
                      logout();
                    }}
                    className="w-full flex items-center gap-2.5 px-3 py-2 text-sm font-medium text-error-600 hover:bg-error-50 transition-colors"
                  >
                    <LogOut size={15} />
                    {t('auth.logout')}
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
      </header>

      <CommandPalette
        open={paletteOpen}
        onClose={() => setPaletteOpen(false)}
        onNavigate={onNavigate}
        routes={routes.map((r) => ({ id: r.id, labelFr: r.labelFr, labelAr: r.labelAr }))}
      />
    </>
  );
}
