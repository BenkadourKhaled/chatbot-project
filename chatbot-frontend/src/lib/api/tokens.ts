/* ============================================================
   CNAS — JWT token store.

   Kept outside React so the fetch layer can attach the bearer
   token to every request without prop drilling. Tokens are
   persisted so a page reload keeps the session.
   ============================================================ */

const ACCESS_KEY = 'cnas-access-token';
const REFRESH_KEY = 'cnas-refresh-token';

let accessToken: string | null = null;
let refreshToken: string | null = null;

function read(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function write(key: string, value: string | null): void {
  try {
    if (value) localStorage.setItem(key, value);
    else localStorage.removeItem(key);
  } catch {
    // Storage disabled / full — the in-memory copy still works for this tab.
  }
}

// Hydrate once at module load.
accessToken = read(ACCESS_KEY);
refreshToken = read(REFRESH_KEY);

export function getAccessToken(): string | null {
  return accessToken;
}

export function getRefreshToken(): string | null {
  return refreshToken;
}

export function setTokens(access: string | null, refresh: string | null): void {
  accessToken = access;
  refreshToken = refresh;
  write(ACCESS_KEY, access);
  write(REFRESH_KEY, refresh);
}

export function clearTokens(): void {
  setTokens(null, null);
}

export function hasSession(): boolean {
  return Boolean(accessToken || refreshToken);
}
