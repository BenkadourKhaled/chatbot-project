/* ============================================================
   CNAS — Centralized HTTP client.

   Single place that talks to the Spring Boot backend:
     - base URL (Vite proxy `/api` -> http://localhost:8086 in dev)
     - bearer token injection
     - transparent refresh on 401 (once per request)
     - normalized ApiError for the UI
   ============================================================ */

import { getAccessToken, getRefreshToken, setTokens, clearTokens } from './tokens';

const BASE_URL = (import.meta.env.VITE_API_BASE_URL as string | undefined) ?? '/api/v1';

export class ApiError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

export interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  signal?: AbortSignal;
  /** Internal: prevents an infinite refresh loop. */
  skipRefresh?: boolean;
  /** Override fetch credentials (default 'omit' for Bearer-only). */
  credentials?: RequestCredentials;
}

interface RefreshResponse {
  access_token?: string;
  accessToken?: string;
  refresh_token?: string;
  refreshToken?: string;
}

async function messageFromResponse(res: Response): Promise<string> {
  try {
    const data = (await res.json()) as unknown;
    if (data && typeof data === 'object') {
      const record = data as Record<string, unknown>;
      if (typeof record.message === 'string' && record.message) return record.message;
      if (typeof record.error === 'string' && record.error) return record.error;
    }
  } catch {
    // Not JSON (e.g. HTML error page) — fall through.
  }
  return `HTTP ${res.status}`;
}

let refreshInFlight: Promise<boolean> | null = null;

function refreshAccessToken(): Promise<boolean> {
  const current = getRefreshToken();
  if (!current) return Promise.resolve(false);

  if (!refreshInFlight) {
    refreshInFlight = (async () => {
      try {
        const res = await fetch(`${BASE_URL}/auth/refresh-token`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify({ refreshToken: current }),
        });
        if (!res.ok) return false;
        const data = (await res.json()) as RefreshResponse;
        const access = data.access_token ?? data.accessToken;
        const refresh = data.refresh_token ?? data.refreshToken ?? current;
        if (!access) return false;
        setTokens(access, refresh);
        return true;
      } catch {
        return false;
      } finally {
        refreshInFlight = null;
      }
    })();
  }
  return refreshInFlight;
}

export async function apiFetch<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { method = 'GET', body, signal, skipRefresh = false, credentials = 'omit' } = options;

  // Lot D 4.3 — multipart uploads send the FormData as-is: fetch sets the
  // boundary itself, and the JSON content-type would break it.
  const isFormData = body instanceof FormData;

  const headers: Record<string, string> = { Accept: 'application/json' };
  if (body !== undefined && !isFormData) headers['Content-Type'] = 'application/json';
  const token = getAccessToken();
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(`${BASE_URL}${path}`, {
    method,
    headers,
    // Bearer-only by default; auth endpoints that rely on cookies may override.
    credentials,
    body: body === undefined ? undefined : isFormData ? body : JSON.stringify(body),
    signal,
  });

  if (res.status === 401 && !skipRefresh) {
    const refreshed = await refreshAccessToken();
    if (refreshed) {
      return apiFetch<T>(path, { ...options, skipRefresh: true });
    }
    clearTokens();
  }

  if (!res.ok) {
    throw new ApiError(res.status, await messageFromResponse(res));
  }

  if (res.status === 204) return undefined as T;
  const text = await res.text();
  if (!text) return undefined as T;
  return JSON.parse(text) as T;
}
