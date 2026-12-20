/* ============================================================
   CNAS — Route registry.

   Single source of truth for:
     - the shell navigation metadata (labels + icon name), and
     - the lazy screen loaders.

   Keeping the loaders here (typed) lets `App` build `lazy()` components
   from them AND lets the sidebar preload a screen on hover / keyboard
   focus / idle time from the exact same module specifier — so the browser
   issues one request, deduped, and the screen opens instantly.
   ============================================================ */

export interface RouteMeta {
  id: string;
  labelFr: string;
  labelAr: string;
  icon: string;
}

export const routes: RouteMeta[] = [
  { id: 'quick-entry', labelFr: 'Saisie rapide', labelAr: 'الإدخال السريع', icon: 'Zap' },
  { id: 'chatbot', labelFr: 'Assistant CNAS', labelAr: 'مساعد CNAS', icon: 'Bot' },
  { id: 'official-answers', labelFr: 'Réponses officielles', labelAr: 'الأجوبة الرسمية', icon: 'BookOpen' },
  { id: 'my-entries', labelFr: 'Mes saisies', labelAr: 'إدخالاتي', icon: 'ClipboardList' },
  { id: 'ranking', labelFr: 'Classement', labelAr: 'التصنيف', icon: 'BarChart3' },
  { id: 'pipeline', labelFr: 'Pipeline', labelAr: 'خط المعالجة', icon: 'GitBranch' },
  { id: 'dashboard', labelFr: 'Tableau de bord', labelAr: 'لوحة القيادة', icon: 'LayoutDashboard' },
  { id: 'data-quality', labelFr: 'Qualité des données', labelAr: 'جودة البيانات', icon: 'ShieldCheck' },
  { id: 'import', labelFr: 'Import', labelAr: 'استيراد', icon: 'Upload' },
  { id: 'admin', labelFr: 'Paramétrage', labelAr: 'الإعدادات', icon: 'Settings' },
  { id: 'shortcuts', labelFr: 'Raccourcis', labelAr: 'اختصارات', icon: 'Keyboard' },
];

/* --- Typed lazy loaders -------------------------------------------------
   Each loader keeps the screen's own prop types, so `lazy(loader)` in App
   stays fully type-checked (no `any`, no casts). */

export const loadQuickEntry = () =>
  import('@/features/quick-entry/QuickEntry').then((m) => ({ default: m.QuickEntry }));

export const loadChatbot = () =>
  import('@/features/chatbot/Chatbot').then((m) => ({ default: m.Chatbot }));

export const loadOfficialAnswers = () =>
  import('@/features/official-answers/OfficialAnswers').then((m) => ({ default: m.OfficialAnswers }));

export const loadMyEntries = () =>
  import('@/features/my-entries/MyEntries').then((m) => ({ default: m.MyEntries }));

export const loadRanking = () =>
  import('@/features/ranking/Ranking').then((m) => ({ default: m.Ranking }));

export const loadPipeline = () =>
  import('@/features/pipeline/Pipeline').then((m) => ({ default: m.Pipeline }));

export const loadDashboard = () =>
  import('@/features/dashboard/Dashboard').then((m) => ({ default: m.Dashboard }));

export const loadDataQuality = () =>
  import('@/features/data-quality/DataQuality').then((m) => ({ default: m.DataQuality }));

export const loadImportData = () =>
  import('@/features/import/ImportData').then((m) => ({ default: m.ImportData }));

export const loadAdminSettings = () =>
  import('@/features/admin-settings/AdminSettings').then((m) => ({ default: m.AdminSettings }));

export const loadShortcuts = () =>
  import('@/features/shortcuts/Shortcuts').then((m) => ({ default: m.Shortcuts }));

/**
 * Prefetchable loaders. `Promise<{ default: ComponentType<...> }>` is
 * assignable to `Promise<unknown>` for every screen, so one map holds them
 * all without a cast.
 */
const prefetchable: Record<string, () => Promise<unknown>> = {
  'quick-entry': loadQuickEntry,
  chatbot: loadChatbot,
  'official-answers': loadOfficialAnswers,
  'my-entries': loadMyEntries,
  ranking: loadRanking,
  pipeline: loadPipeline,
  dashboard: loadDashboard,
  'data-quality': loadDataQuality,
  import: loadImportData,
  admin: loadAdminSettings,
  shortcuts: loadShortcuts,
};

/** Screens an agent opens most often — used for idle warm-up. */
export const LIKELY_NEXT_ROUTES: string[] = ['official-answers', 'ranking', 'my-entries'];

const started = new Set<string>();

/** Load a screen's code ahead of the click (hover, focus, idle). No-op if already requested. */
export function prefetchRoute(id: string): void {
  if (started.has(id)) return;
  const load = prefetchable[id];
  if (!load) return;
  started.add(id);
  void load().catch(() => {
    // Allow a later retry if the chunk failed to load (offline, new deploy).
    started.delete(id);
  });
}
