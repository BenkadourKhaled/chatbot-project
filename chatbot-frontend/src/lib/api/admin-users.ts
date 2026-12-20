/* ============================================================
   Administration of user accounts (phase 2.2).

   Console-only endpoints (`/admin/users`, ADMIN role): list with
   server-side search/filter/pagination, create, role change,
   activation toggle, password reset.

   Deliberately no delete: an account is deactivated so its history
   stays readable (soft delete, same rule as the backend).
   ============================================================ */

import { apiFetch } from './client';
import { toQuery } from './query';
import type { PageResponse } from './types';

/** Backend role names (`DataInitializer`) ↔ front roles in `@/lib/auth`. */
export type AdminRole = 'USER' | 'SUPERVISOR' | 'ADMIN';

export interface AdminUser {
  id: number;
  firstname: string;
  lastname: string;
  email: string;
  role: AdminRole;
  active: boolean;
}

export interface AdminUsersParams {
  q?: string;
  role?: AdminRole;
  active?: boolean;
  /** Zero-based page index (backend contract). */
  page?: number;
  size?: number;
}

export interface AdminUserCreateInput {
  firstname: string;
  lastname: string;
  email: string;
  password: string;
  role: AdminRole;
}

export type AdminUserPatch = { role?: AdminRole } & { active?: boolean };

/**
 * No shared cache here: the console must reflect every mutation
 * immediately (the caller refetches after each write).
 */
export function listAdminUsers(
  params: AdminUsersParams = {},
  signal?: AbortSignal,
): Promise<PageResponse<AdminUser>> {
  return apiFetch<PageResponse<AdminUser>>(`/admin/users${toQuery({ ...params })}`, {
    signal,
  });
}

export function createAdminUser(
  input: AdminUserCreateInput,
  signal?: AbortSignal,
): Promise<AdminUser> {
  return apiFetch<AdminUser>('/admin/users', {
    method: 'POST',
    body: input,
    signal,
  });
}

/** Role change and/or activation (`active: false` = deactivation). */
export function patchAdminUser(
  id: number,
  patch: AdminUserPatch,
  signal?: AbortSignal,
): Promise<AdminUser> {
  return apiFetch<AdminUser>(`/admin/users/${id}`, {
    method: 'PATCH',
    body: patch,
    signal,
  });
}

export function resetAdminUserPassword(
  id: number,
  password: string,
  signal?: AbortSignal,
): Promise<void> {
  return apiFetch<void>(`/admin/users/${id}/password`, {
    method: 'POST',
    body: { password },
    signal,
  });
}
