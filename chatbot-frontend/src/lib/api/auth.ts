/* ============================================================
   CNAS — Authentication API (Spring Security + JWT).
   ============================================================ */

import { apiFetch } from './client';
import { setTokens, clearTokens } from './tokens';
import type { Role } from '@/lib/auth';

export interface AuthResult {
  id: number;
  email: string;
  roles: string[];
  access_token: string;
  refresh_token: string;
  token_type: string;
}

/** POST /api/v1/auth/authenticate — stores the returned tokens. */
export async function loginRequest(email: string, password: string): Promise<AuthResult> {
  const data = await apiFetch<AuthResult>('/auth/authenticate', {
    method: 'POST',
    body: { email, password },
    skipRefresh: true,
  });
  setTokens(data.access_token || null, data.refresh_token || null);
  return data;
}

import { getRefreshToken } from './tokens';

/** POST /api/v1/auth/logout — clears the local session (best effort).
 * Sends both cookie (credentials: include) and refresh token in body as a fallback.
 */
export async function logoutRequest(): Promise<void> {
  const refreshToken = getRefreshToken();
  try {
    await apiFetch<void>('/auth/logout', {
      method: 'POST',
      skipRefresh: true,
      credentials: 'include',
      body: refreshToken ? { refreshToken } : undefined,
    });
  } catch {
    // Revocation is best-effort; the local tokens are cleared regardless.
  } finally {
    clearTokens();
  }
}

/** Map Spring Security authorities (ROLE_*) to the front's role ids. */
export function roleFromAuthorities(roles: string[] | undefined): Role {
  const upper = (roles ?? []).map((r) => r.toUpperCase());
  if (upper.includes('ROLE_ADMIN')) return 'admin';
  if (upper.includes('ROLE_SUPERVISOR')) return 'supervisor';
  return 'agent';
}
