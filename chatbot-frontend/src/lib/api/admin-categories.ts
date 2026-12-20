/* ============================================================
   Administration of categories (phase 2.4).

   Console-only endpoints (`/admin/categories`, ADMIN role): paged
   list with server-side search/filter, create, partial update,
   soft delete (deactivate).

   The `code` is the stable slug referenced by `questions.category`
   and `qa_pairs.category`; it is immutable after creation.
   ============================================================ */

import { apiFetch } from './client';
import { toQuery } from './query';
import type { PageResponse } from './types';

export interface AdminCategory {
  id: number;
  code: string;
  labelFr: string;
  labelAr: string;
  color: string;
  icon: string;
  active: boolean;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}

export interface AdminCategoriesParams {
  q?: string;
  active?: boolean;
  /** Zero-based page index (backend contract). */
  page?: number;
  size?: number;
}

export interface AdminCategoryCreateInput {
  code: string;
  labelFr: string;
  labelAr: string;
  color: string;
  icon: string;
  sortOrder?: number;
}

export type AdminCategoryPatch = Partial<Omit<AdminCategoryCreateInput, 'code'>> & {
  active?: boolean;
};

/**
 * No shared cache here: the console must reflect every mutation
 * immediately (the caller refetches after each write).
 */
export function listAdminCategories(
  params: AdminCategoriesParams = {},
  signal?: AbortSignal,
): Promise<PageResponse<AdminCategory>> {
  return apiFetch<PageResponse<AdminCategory>>(`/admin/categories/search${toQuery({ ...params })}`, {
    signal,
  });
}

/** Full active list (for pickers / sidebar; no paging). */
export function listActiveCategories(signal?: AbortSignal): Promise<AdminCategory[]> {
  return apiFetch<AdminCategory[]>('/admin/categories', { signal });
}

export function createAdminCategory(
  input: AdminCategoryCreateInput,
  signal?: AbortSignal,
): Promise<AdminCategory> {
  return apiFetch<AdminCategory>('/admin/categories', {
    method: 'POST',
    body: input,
    signal,
  });
}

/** Partial update (labels, color, icon, active, order). */
export function patchAdminCategory(
  id: number,
  patch: AdminCategoryPatch,
  signal?: AbortSignal,
): Promise<AdminCategory> {
  return apiFetch<AdminCategory>(`/admin/categories/${id}`, {
    method: 'PATCH',
    body: patch,
    signal,
  });
}

/** Soft delete: the category is deactivated, existing questions keep their text. */
export function deactivateAdminCategory(id: number, signal?: AbortSignal): Promise<void> {
  return apiFetch<void>(`/admin/categories/${id}`, {
    method: 'DELETE',
    signal,
  });
}
