import { useState, useEffect, useMemo, useCallback, useRef, lazy, Suspense, useTransition } from 'react';
import { ConfigProvider, useConfig } from '@/config/ConfigProvider';
import { I18nProvider } from '@/config/I18nProvider';
import { AuthProvider, useAuth } from '@/config/AuthProvider';
import { Header } from '@/components/Header';
import { Sidebar } from '@/components/Sidebar';
import { Onboarding } from '@/components/Onboarding';
import { ToastContainer } from '@/design/Toast';
import { matchesShortcut } from '@/lib/shortcuts';
import { onIdle } from '@/lib/idle';
import {
  routes,
  prefetchRoute,
  LIKELY_NEXT_ROUTES,
  loadQuickEntry,
  loadChatbot,
  loadOfficialAnswers,
  loadMyEntries,
  loadRanking,
  loadPipeline,
  loadDashboard,
  loadDataQuality,
  loadImportData,
  loadAdminSettings,
  loadShortcuts,
} from '@/lib/routes';

/* Every screen is code-split: nothing beyond the shell is downloaded until
   the agent opens (or hovers) a screen. `lazy(loader)` keeps each screen's
   own prop types, so this file stays fully type-checked. */
const QuickEntry = lazy(loadQuickEntry);
const Chatbot = lazy(loadChatbot);
const OfficialAnswers = lazy(loadOfficialAnswers);
const MyEntries = lazy(loadMyEntries);
const Ranking = lazy(loadRanking);
const Pipeline = lazy(loadPipeline);
const Dashboard = lazy(loadDashboard);
const DataQuality = lazy(loadDataQuality);
const ImportData = lazy(loadImportData);
const AdminSettings = lazy(loadAdminSettings);
const Shortcuts = lazy(loadShortcuts);
const Login = lazy(() => import('@/features/auth/Login').then((m) => ({ default: m.Login })));

type SkeletonVariant = 'list' | 'cards' | 'table' | 'board' | 'form';

/** Skeleton sized like the screen it replaces, so nothing jumps when it lands. */
function ScreenSkeleton({ variant }: { variant: SkeletonVariant }) {
  const width = variant === 'board' ? 'max-w-7xl' : 'max-w-6xl';
  return (
    <div className={`${width} mx-auto px-4 py-6`} aria-hidden="true">
      <div className="h-7 w-56 rounded cnas-skeleton" />
      <div className="h-4 w-80 rounded cnas-skeleton mt-3" />

      {variant === 'list' && (
        <div className="mt-5 space-y-3">
          <div className="h-[52px] rounded-lg cnas-skeleton" />
          <div className="flex flex-wrap gap-2">
            {[64, 96, 72, 88].map((w) => (
              <div key={w} className="h-7 rounded-full cnas-skeleton" style={{ width: w }} />
            ))}
          </div>
          {[16, 16, 16, 16, 16, 16].map((h, i) => (
            <div key={i} className="rounded-lg cnas-skeleton" style={{ height: `${h * 4}px` }} />
          ))}
        </div>
      )}

      {variant === 'cards' && (
        <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="h-32 rounded-lg cnas-skeleton" />
          ))}
        </div>
      )}

      {variant === 'table' && (
        <div className="mt-5 space-y-2">
          <div className="h-10 rounded-md cnas-skeleton" />
          {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
            <div key={i} className="h-11 rounded-md cnas-skeleton" />
          ))}
        </div>
      )}

      {variant === 'board' && (
        <div className="mt-5 grid gap-3 md:grid-cols-4">
          {[0, 1, 2, 3].map((col) => (
            <div key={col} className="space-y-2">
              <div className="h-8 rounded-md cnas-skeleton" />
              {[0, 1, 2].map((i) => (
                <div key={i} className="h-20 rounded-lg cnas-skeleton" />
              ))}
            </div>
          ))}
        </div>
      )}

      {variant === 'form' && (
        <div className="mt-5 space-y-4">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="space-y-2">
              <div className="h-4 w-40 rounded cnas-skeleton" />
              <div className="h-11 rounded-lg cnas-skeleton" />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

const SKELETON_BY_ROUTE: Record<string, SkeletonVariant> = {
  'quick-entry': 'list',
  chatbot: 'form',
  'official-answers': 'cards',
  'my-entries': 'list',
  ranking: 'table',
  pipeline: 'board',
  dashboard: 'cards',
  'data-quality': 'table',
  import: 'form',
  admin: 'form',
  shortcuts: 'list',
};

function BrandLoading() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-neutral-50" aria-hidden="true">
      <div className="w-full max-w-sm space-y-4 px-6">
        <div className="h-10 w-10 rounded-md cnas-skeleton mx-auto" />
        <div className="h-11 rounded-lg cnas-skeleton" />
        <div className="h-11 rounded-lg cnas-skeleton" />
        <div className="h-11 rounded-lg cnas-skeleton" />
      </div>
    </div>
  );
}

function parseHash(): { route: string; params: URLSearchParams } {
  const raw = window.location.hash.slice(1);
  const qIndex = raw.indexOf('?');
  const route = qIndex >= 0 ? raw.slice(0, qIndex) : raw;
  const params = new URLSearchParams(qIndex >= 0 ? raw.slice(qIndex + 1) : '');
  return { route, params };
}

function AppContent() {
  const { isAuthenticated, hasAccess, homeRoute } = useAuth();
  const { config } = useConfig();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const [initial] = useState(() => parseHash());
  const [route, setRoute] = useState<string>(() => {
    const fromHash = routes.find((r) => r.id === initial.route)?.id;
    return fromHash && hasAccess(fromHash) ? fromHash : homeRoute;
  });
  const [routeParams, setRouteParams] = useState<URLSearchParams>(() => initial.params);

  // Route changes are transitions: React keeps the current screen on
  // screen while the next chunk downloads → no flash of empty skeleton.
  const [, startTransition] = useTransition();

  // Only routes the current role is allowed to open.
  const allowedRoutes = useMemo(() => routes.filter((r) => hasAccess(r.id)), [hasAccess]);

  const navigate = useCallback(
    (r: string) => {
      if (!hasAccess(r)) return;
      startTransition(() => {
        setRouteParams(new URLSearchParams());
        setRoute(r);
        window.location.hash = r;
      });
    },
    [hasAccess]
  );

  // Keep the current route inside the role's scope.
  useEffect(() => {
    if (!hasAccess(route)) setRoute(homeRoute);
  }, [hasAccess, route, homeRoute]);

  // react to hash changes (deep-links, back/forward).
  useEffect(() => {
    const onHash = () => {
      const { route: r, params } = parseHash();
      if (routes.find((x) => x.id === r) && hasAccess(r)) {
        startTransition(() => {
          setRoute(r);
          setRouteParams(params);
        });
      }
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, [hasAccess]);

  // Configurable shortcut to open the official answers screen.
  useEffect(() => {
    const combo = config.shortcuts.find((s) => s.action === 'open-official-answers')?.keys;
    if (!combo || !hasAccess('official-answers')) return;
    const onKey = (e: KeyboardEvent) => {
      if (matchesShortcut(e, combo)) {
        e.preventDefault();
        navigate('official-answers');
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [config.shortcuts, hasAccess, navigate]);

  // Warm the screens an agent is most likely to open next, once idle.
  // Never on the critical path: it runs after the first screen is usable.
  const warmedRef = useRef(false);
  useEffect(() => {
    if (!isAuthenticated || warmedRef.current) return;
    warmedRef.current = true;
    const ids = LIKELY_NEXT_ROUTES.filter((id) => hasAccess(id));
    if (ids.length === 0) return;
    onIdle(() => ids.forEach(prefetchRoute));
    // Intentionally no cleanup: a one-shot warm-up that is harmless after unmount.
  }, [isAuthenticated, hasAccess]);

  if (!isAuthenticated) {
    return (
      <Suspense fallback={<BrandLoading />}>
        <Login />
      </Suspense>
    );
  }

  const renderScreen = () => {
    switch (route) {
      case 'quick-entry':
        return <QuickEntry prefill={routeParams.get('prefill') ?? undefined} />;
      case 'chatbot':
        return <Chatbot />;
      case 'official-answers':
        return <OfficialAnswers initialQaId={routeParams.get('id')} />;
      case 'my-entries':
        return <MyEntries />;
      case 'ranking':
        return (
          <Ranking
            editQaId={routeParams.get('editQa') ?? undefined}
            initialSearch={routeParams.get('q') ?? undefined}
          />
        );
      case 'pipeline':
        return <Pipeline />;
      case 'dashboard':
        return <Dashboard />;
      case 'data-quality':
        return <DataQuality />;
      case 'import':
        return <ImportData />;
      case 'admin':
        return <AdminSettings />;
      case 'shortcuts':
        return <Shortcuts />;
      default:
        return <QuickEntry />;
    }
  };

  return (
    <div className="min-h-screen bg-neutral-50 flex">
      <Sidebar
        currentRoute={route}
        onNavigate={navigate}
        open={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
      />
      <div className="flex-1 flex flex-col min-w-0">
        <Header
          onNavigate={navigate}
          currentRoute={route}
          routes={allowedRoutes}
          onToggleSidebar={() => setSidebarOpen((s) => !s)}
          sidebarOpen={sidebarOpen}
        />
        <main className="flex-1 overflow-y-auto">
          <Suspense fallback={<ScreenSkeleton variant={SKELETON_BY_ROUTE[route] ?? 'list'} />}>
            {renderScreen()}
          </Suspense>
        </main>
      </div>
      <Onboarding currentRoute={route} />
      <ToastContainer />
    </div>
  );
}

function App() {
  return (
    <ConfigProvider>
      <I18nProvider>
        <AuthProvider>
          <AppContent />
        </AuthProvider>
      </I18nProvider>
    </ConfigProvider>
  );
}

export default App;
