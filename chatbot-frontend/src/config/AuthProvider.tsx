import {
  createContext,
  useContext,
  useState,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  type ReactNode,
} from 'react';
import {
  canAccess,
  firstRoute,
  getRole,
  initialsFromName,
  loadUsers,
  type Role,
  type RoleMeta,
  type TestUser,
} from '@/lib/auth';
import { loginRequest, logoutRequest, roleFromAuthorities } from '@/lib/api/auth';
import { clearTokens, hasSession } from '@/lib/api/tokens';
import { clearCache } from '@/lib/api/cache';
import { prefetchCommonData } from '@/lib/api/prefetch';

type AuthStatus = 'idle' | 'authenticating' | 'authenticated';

interface AuthContextValue {
  user: TestUser | null;
  role: RoleMeta | null;
  status: AuthStatus;
  /** Error code, translated by the consumer (e.g. 'invalid', 'inactive'). */
  error: string | null;
  isAuthenticated: boolean;
  login: (email: string, password: string) => Promise<boolean>;
  logout: () => void;
  hasAccess: (route: string) => boolean;
  homeRoute: string;
  clearError: () => void;

  /**
   * Read-only view of the local demo identities: they back the login screen
   * list and enrich the session (name/initials). Account mutations go through
   * the admin API (`UsersTab`), never through this store.
   */
  users: TestUser[];
}

const AuthContext = createContext<AuthContextValue | null>(null);

const STORAGE_KEY = 'cnas-auth-user';

function readStoredUser(users: TestUser[]): TestUser | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    // The session only survives a reload while JWT tokens are still present.
    if (!hasSession()) return null;
    const parsed = JSON.parse(raw) as Partial<TestUser>;
    if (!parsed?.email || !parsed.role) return null;
    const email = parsed.email;
    const role = parsed.role as Role;
    // Enrich with the local profile when the account is also managed here.
    const local = users.find((u) => u.email.toLowerCase() === email.toLowerCase());
    const name = local?.name || parsed.name || email.split('@')[0];
    return {
      id: parsed.id ?? `user-${email}`,
      name,
      email,
      password: '',
      role,
      initials: initialsFromName(name),
      wilaya: local?.wilaya ?? parsed.wilaya ?? '',
      agency: local?.agency ?? parsed.agency ?? '',
      poste: local?.poste ?? parsed.poste ?? '',
      active: true,
    };
  } catch {
    return null;
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [users] = useState<TestUser[]>(() => loadUsers());
  const [user, setUser] = useState<TestUser | null>(() => readStoredUser(loadUsers()));
  const [status, setStatus] = useState<AuthStatus>(() =>
    readStoredUser(loadUsers()) ? 'authenticated' : 'idle'
  );
  const [error, setError] = useState<string | null>(null);

  // Warm the shared cache once per app load when a session is restored, so the
  // first screen paints from cache instead of waiting on the network.
  const warmedRef = useRef(false);
  useEffect(() => {
    if (user && !warmedRef.current) {
      warmedRef.current = true;
      prefetchCommonData();
    }
  }, [user]);

  const login = useCallback(
    async (email: string, password: string) => {
      setStatus('authenticating');
      setError(null);

      try {
        // Real authentication against the Spring Boot backend (JWT).
        const result = await loginRequest(email.trim(), password);
        const role = roleFromAuthorities(result.roles);
        const local = users.find((u) => u.email.toLowerCase() === result.email.toLowerCase());
        const name = local?.name || result.email.split('@')[0];

        const sessionUser: TestUser = {
          id: String(result.id),
          name,
          email: result.email,
          password: '',
          role,
          initials: initialsFromName(name),
          wilaya: local?.wilaya ?? '',
          agency: local?.agency ?? '',
          poste: local?.poste ?? '',
          active: true,
        };

        setUser(sessionUser);
        localStorage.setItem(STORAGE_KEY, JSON.stringify(sessionUser));
        setStatus('authenticated');
        // Preload the collections every screen reads from.
        prefetchCommonData();
        return true;
      } catch {
        setStatus('idle');
        setError('invalid');
        return false;
      }
    },
    [users]
  );

  const logout = useCallback(() => {
    clearTokens();
    void logoutRequest();
    // Never let the next session see the previous user's cached data.
    clearCache();
    setUser(null);
    setStatus('idle');
    setError(null);
    localStorage.removeItem(STORAGE_KEY);
  }, []);

  const clearError = useCallback(() => setError(null), []);

  const hasAccess = useCallback(
    (route: string) => (user ? canAccess(user.role, route) : false),
    [user]
  );

  const role = useMemo(() => (user ? getRole(user.role) : null), [user]);
  const homeRoute = useMemo(() => (user ? firstRoute(user.role) : 'quick-entry'), [user]);

  const value: AuthContextValue = {
    user,
    role,
    status,
    error,
    isAuthenticated: !!user,
    login,
    logout,
    hasAccess,
    homeRoute,
    clearError,
    users,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
