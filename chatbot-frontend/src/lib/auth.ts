/* ============================================================
   Auth, Roles & Access Control
   Client-side demo authentication (test accounts) + role matrix.
   Swap `authenticate` for Supabase Auth later without touching UI.
   ============================================================ */

export type Role = 'agent' | 'supervisor' | 'admin';

export type BadgeColor =
  | 'primary'
  | 'secondary'
  | 'accent'
  | 'success'
  | 'warning'
  | 'error'
  | 'neutral';

export interface RoleMeta {
  id: Role;
  labelFr: string;
  labelAr: string;
  descFr: string;
  descAr: string;
  color: BadgeColor;
  /** Routes this role is allowed to open. */
  routes: string[];
}

export interface TestUser {
  id: string;
  name: string;
  email: string;
  password: string;
  role: Role;
  initials: string;
  wilaya: string;
  agency: string;
  poste: string;
  /** Disabled accounts keep their history but can no longer sign in. */
  active: boolean;
}

/** Every route declared in App.tsx. */
export const ALL_ROUTES = [
  'quick-entry',
  'chatbot',
  'official-answers',
  'my-entries',
  'ranking',
  'pipeline',
  'dashboard',
  'data-quality',
  'import',
  'admin',
  'shortcuts',
] as const;

export type RouteId = (typeof ALL_ROUTES)[number];

/** The role matrix — single source of truth for permissions. */
export const ROLES: Record<Role, RoleMeta> = {
  agent: {
    id: 'agent',
    labelFr: 'Agent de guichet',
    labelAr: 'موظف الشباك',
    descFr: 'Saisie des questions au guichet et suivi de ses propres saisies.',
    descAr: 'إدخال أسئلة المستخدمين ومتابعة إدخالاته الخاصة.',
    color: 'secondary',
    routes: ['quick-entry', 'chatbot', 'official-answers', 'my-entries', 'shortcuts'],
  },
  supervisor: {
    id: 'supervisor',
    labelFr: 'Superviseur / Analyste',
    labelAr: 'مشرف / محلل',
    descFr: 'Regroupement, conversion en Q/R, analyse et qualité des données.',
    descAr: 'التجميع، التحويل إلى س/ج، التحليل وجودة البيانات.',
    color: 'accent',
    routes: [
      'quick-entry',
      'chatbot',
      'official-answers',
      'my-entries',
      'ranking',
      'pipeline',
      'dashboard',
      'data-quality',
      'shortcuts',
    ],
  },
  admin: {
    id: 'admin',
    labelFr: 'Administrateur',
    labelAr: 'مدير النظام',
    descFr: 'Accès complet : paramétrage, import/export et confidentialité (DLP).',
    descAr: 'وصول كامل: الإعدادات، الاستيراد/التصدير والسرية (DLP).',
    color: 'primary',
    routes: [...ALL_ROUTES],
  },
};

/** Demo accounts — seed data for the user store (3 roles for testing). */
export const TEST_USERS: TestUser[] = [
  {
    id: 'agent-01',
    name: 'Amine Khelifi',
    email: 'agent@cnas.dz',
    password: 'agent123',
    role: 'agent',
    initials: 'AK',
    wilaya: 'Alger (16)',
    agency: 'Agence Centre',
    poste: 'Guichet 3',
    active: true,
  },
  {
    id: 'supervisor-01',
    name: 'Yasmine Boudali',
    email: 'superviseur@cnas.dz',
    password: 'super123',
    role: 'supervisor',
    initials: 'YB',
    wilaya: 'Alger (16)',
    agency: 'Direction régionale',
    poste: 'Superviseur Q/R',
    active: true,
  },
  {
    id: 'admin-01',
    name: 'Karim Meziane',
    email: 'admin@cnas.dz',
    password: 'admin123',
    role: 'admin',
    initials: 'KM',
    wilaya: 'Alger (16)',
    agency: 'Siège — DSI',
    poste: 'Administrateur plateforme',
    active: true,
  },
  {
    id: 'agent-02',
    name: 'Nabil Hamdi',
    email: 'agent2@cnas.dz',
    password: 'agent123',
    role: 'agent',
    initials: 'NH',
    wilaya: 'Oran (31)',
    agency: 'Agence Oran',
    poste: 'Guichet 1',
    active: true,
  },
  {
    id: 'supervisor-02',
    name: 'Salima Merabet',
    email: 'superviseur2@cnas.dz',
    password: 'super123',
    role: 'supervisor',
    initials: 'SM',
    wilaya: 'Constantine (25)',
    agency: 'Direction régionale',
    poste: 'Analyste Q/R',
    active: true,
  },
  {
    id: 'admin-02',
    name: 'Rachid Belkacem',
    email: 'admin2@cnas.dz',
    password: 'admin123',
    role: 'admin',
    initials: 'RB',
    wilaya: 'Alger (16)',
    agency: 'Siège — Audit',
    poste: 'Administrateur (audit)',
    active: true,
  },
];

/** localStorage key holding the managed users (seeded from TEST_USERS). */
export const USERS_STORAGE_KEY = 'cnas-users';

/** Build the "AK" style initials from a full name. */
export function initialsFromName(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '??';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

/**
 * Load the managed users.
 * Falls back to (a copy of) the demo accounts the first time, and normalizes
 * legacy payloads that predate the `active` field.
 */
export function loadUsers(): TestUser[] {
  try {
    const raw = localStorage.getItem(USERS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return (parsed as Partial<TestUser>[])
          .filter(
            (u): u is TestUser =>
              !!u && typeof u.email === 'string' && typeof u.role === 'string'
          )
          .map((u) => ({ ...u, active: u.active !== false }));
      }
    }
  } catch {
    // fall through to the seed
  }
  return TEST_USERS.map((u) => ({ ...u }));
}

export function saveUsers(users: TestUser[]): void {
  try {
    localStorage.setItem(USERS_STORAGE_KEY, JSON.stringify(users));
  } catch {
    // storage full / disabled — ignore
  }
}

export function resetUsers(): TestUser[] {
  const seed = TEST_USERS.map((u) => ({ ...u }));
  saveUsers(seed);
  return seed;
}

export function getRole(role: Role): RoleMeta {
  return ROLES[role];
}

export function canAccess(role: Role, route: string): boolean {
  return ROLES[role].routes.includes(route);
}

/** First route a role is allowed to open (fallback after login / denied access). */
export function firstRoute(role: Role): string {
  return ROLES[role].routes[0];
}

/**
 * Validate credentials against the managed accounts.
 * Case-insensitive email, exact password, active accounts only.
 */
export function authenticate(
  email: string,
  password: string,
  users: TestUser[] = loadUsers()
): TestUser | null {
  const normalized = email.trim().toLowerCase();
  const found = users.find(
    (u) =>
      u.email.toLowerCase() === normalized &&
      u.password === password &&
      u.active !== false
  );
  return found ?? null;
}
