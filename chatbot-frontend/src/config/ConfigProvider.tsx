import { createContext, useContext, useState, useCallback, useEffect, type ReactNode } from 'react';
// Type-only import: erased at build time, so it does NOT pull Zod in.
import type { UIConfig } from './schema';
import { defaultConfig } from './defaults';
import { onIdle } from '@/lib/idle';

interface ConfigContextValue {
  config: UIConfig;
  setConfig: (config: UIConfig) => void;
  updateConfig: (partial: Partial<UIConfig>) => void;
  resetConfig: () => void;
  exportConfig: () => string;
  /** Validates with Zod, which is loaded on demand (never on the startup path). */
  importConfig: (json: string) => Promise<{ ok: boolean; error?: string }>;
}

const ConfigContext = createContext<ConfigContextValue | null>(null);

const STORAGE_KEY = 'cnas-ui-config';

/**
 * Marks a stored config as already validated against the current schema.
 *
 * Bump this whenever `schema.ts` changes shape (see the note in that file).
 * Without it, every session would download Zod (~27 kB gzip) on idle just to
 * re-check a config this same app version already accepted. With it, Zod is
 * fetched at most once per schema version, and never on the startup path.
 */
const CONFIG_VERSION = 2;
const VERSION_KEY = 'cnas-ui-config-version';

/** Top-level keys the shell reads as arrays at first render. */
const ARRAY_KEYS = [
  'categories',
  'statuses',
  'dlpRules',
  'shortcuts',
  'widgets',
  'tableColumns',
  'quickEntryFields',
  'conversionFields',
  'savedViews',
] as const;

/** Top-level keys the shell reads as objects at first render. */
const OBJECT_KEYS = ['app', 'thresholds', 'theme'] as const;

function readStored(): unknown {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    return stored ? JSON.parse(stored) : undefined;
  } catch {
    return undefined;
  }
}

function readStoredVersion(): number {
  try {
    return Number(localStorage.getItem(VERSION_KEY)) || 0;
  } catch {
    return 0;
  }
}

/** Persist the config and mark it as validated for the current schema. */
function persistConfig(next: UIConfig): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    localStorage.setItem(VERSION_KEY, String(CONFIG_VERSION));
  } catch {
    /* storage unavailable: keep the in-memory config */
  }
}

function clearStored(): void {
  try {
    localStorage.removeItem(STORAGE_KEY);
    localStorage.removeItem(VERSION_KEY);
  } catch {
    /* ignore */
  }
}

/**
 * Cheap, dependency-free plausibility check.
 *
 * Zod weighs ~27 kB gzip and must stay off the critical path, so the stored
 * configuration is only deep-validated later (see the idle effect below).
 * This guard is just strong enough that a tampered or truncated entry cannot
 * make the shell crash on `config.categories.map(...)`. A config it accepts
 * but Zod later rejects is replaced by the defaults.
 */
function isPlausibleConfig(raw: unknown): raw is UIConfig {
  if (typeof raw !== 'object' || raw === null) return false;
  const candidate = raw as Record<string, unknown>;
  for (const key of ARRAY_KEYS) if (!Array.isArray(candidate[key])) return false;
  for (const key of OBJECT_KEYS) {
    const value = candidate[key];
    if (typeof value !== 'object' || value === null || Array.isArray(value)) return false;
  }
  return true;
}

/**
 * Backfill sections introduced after a stored config was saved.
 *
 * Dependency-free on purpose: it must work before Zod is available, and it is
 * what keeps a config saved by an older version from crashing the shell. The
 * deep Zod validation that follows is the authoritative check.
 */
/**
 * Icon-library refresh (see the journal): the expressive icon set replaced
 * some default category icons. A stored config keeps whatever the admin
 * saved — an icon is only swapped when it still equals the OLD default for
 * that exact category id, so genuinely custom choices are preserved.
 * Dependency-free on purpose (runs before the deep Zod validation).
 */
const CATEGORY_ICON_MIGRATION: Readonly<Record<string, { from: string; to: string }>> = {
  'carte-chifa': { from: 'CreditCard', to: 'IdCard' },
  remboursement: { from: 'Receipt', to: 'HandCoins' },
  indemnites: { from: 'CalendarDays', to: 'Banknote' },
  'at-mp': { from: 'AlertTriangle', to: 'HardHat' },
  'services-en-ligne': { from: 'Globe', to: 'MonitorSmartphone' },
};

function hydrateConfig(cfg: UIConfig): UIConfig {
  const merged: UIConfig = {
    ...defaultConfig,
    ...cfg,
    categories: cfg.categories.map((category) => {
      const refreshed = CATEGORY_ICON_MIGRATION[category.id];
      return refreshed && category.icon === refreshed.from
        ? { ...category, icon: refreshed.to }
        : category;
    }),
    app: { ...defaultConfig.app, ...cfg.app },
    thresholds: { ...defaultConfig.thresholds, ...cfg.thresholds },
    theme: { ...defaultConfig.theme, ...cfg.theme },
    publishedAnswers: { ...defaultConfig.publishedAnswers, ...cfg.publishedAnswers },
  };

  // Backfill widgets and shortcuts added after the config was saved, keeping
  // the agent's existing enabled/order choices.
  const widgetIds = new Set(merged.widgets.map((w) => w.id));
  const missingWidgets = defaultConfig.widgets.filter((w) => !widgetIds.has(w.id));
  const shortcutIds = new Set(merged.shortcuts.map((s) => s.id));
  const missingShortcuts = defaultConfig.shortcuts.filter((s) => !shortcutIds.has(s.id));
  if (missingWidgets.length === 0 && missingShortcuts.length === 0) return merged;

  return {
    ...merged,
    widgets: [...merged.widgets, ...missingWidgets],
    shortcuts: [...merged.shortcuts, ...missingShortcuts],
  };
}

export function ConfigProvider({ children }: { children: ReactNode }) {
  const [config, setConfigState] = useState<UIConfig>(() => {
    const raw = readStored();
    return isPlausibleConfig(raw) ? hydrateConfig(raw) : defaultConfig;
  });

  // Deep validation, deferred to the browser's idle time and skipped entirely
  // when the stored config carries the current version marker. Zod is
  // code-split: a steady-state session never downloads it at all. A config
  // that fails validation is dropped in favour of the defaults.
  useEffect(() => {
    let cancelled = false;
    const cancelIdle = onIdle(() => {
      void (async () => {
        const stored = readStored();
        // No stored config: the defaults are authoritative, nothing to check.
        if (stored === undefined || cancelled) return;
        // Already validated by this app version: skip the download.
        if (readStoredVersion() >= CONFIG_VERSION) return;
        const { uiConfigSchema } = await import('./schema');
        if (cancelled) return;
        if (uiConfigSchema.safeParse(stored).success) {
          try {
            localStorage.setItem(VERSION_KEY, String(CONFIG_VERSION));
          } catch {
            /* ignore */
          }
          return;
        }
        setConfigState(defaultConfig);
        clearStored();
      })();
    });
    return () => {
      cancelled = true;
      cancelIdle();
    };
  }, []);

  const setConfig = useCallback((newConfig: UIConfig) => {
    setConfigState(newConfig);
    persistConfig(newConfig);
  }, []);

  const updateConfig = useCallback((partial: Partial<UIConfig>) => {
    setConfigState((prev) => {
      const next = { ...prev, ...partial };
      persistConfig(next);
      return next;
    });
  }, []);

  const resetConfig = useCallback(() => {
    setConfigState(defaultConfig);
    clearStored();
  }, []);

  const exportConfig = useCallback(() => JSON.stringify(config, null, 2), [config]);

  const importConfig = useCallback(
    async (json: string): Promise<{ ok: boolean; error?: string }> => {
      let raw: unknown;
      try {
        raw = JSON.parse(json);
      } catch {
        return { ok: false, error: 'Invalid JSON' };
      }
      const { uiConfigSchema } = await import('./schema');
      const parsed = uiConfigSchema.safeParse(raw);
      if (!parsed.success) {
        return { ok: false, error: parsed.error.issues[0]?.message || 'Invalid config' };
      }
      const hydrated = hydrateConfig(parsed.data);
      setConfigState(hydrated);
      persistConfig(hydrated);
      return { ok: true };
    },
    []
  );

  // Apply density to document
  useEffect(() => {
    document.documentElement.setAttribute('data-density', config.theme.density);
  }, [config.theme.density]);

  // Apply font size to document
  useEffect(() => {
    document.documentElement.setAttribute('data-font-size', config.theme.fontSize);
  }, [config.theme.fontSize]);

  return (
    <ConfigContext.Provider value={{ config, setConfig, updateConfig, resetConfig, exportConfig, importConfig }}>
      {children}
    </ConfigContext.Provider>
  );
}

export function useConfig() {
  const ctx = useContext(ConfigContext);
  if (!ctx) throw new Error('useConfig must be used within ConfigProvider');
  return ctx;
}
