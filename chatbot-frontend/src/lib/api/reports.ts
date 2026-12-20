/* ============================================================
   CNAS — Reports API (replaces the local `qa_reports` store).

   Reads go through the shared cache; creating a report invalidates
   it so the editor queue stays accurate.
   ============================================================ */

import { apiFetch } from './client';
import { cached, invalidate } from './cache';

const PREFIX = 'reports:';

export interface ApiReport {
  id: string;
  qa_id: string | null;
  reason: string;
  comment: string | null;
  reporter_ref: string | null;
  status: string;
  created_at: string;
}

export interface ReportCreate {
  qa_id: string;
  reason: string;
  comment?: string;
  reporter_ref?: string;
}

export function listReports(qaId?: string, signal?: AbortSignal): Promise<ApiReport[]> {
  const query = qaId ? `?qa_id=${encodeURIComponent(qaId)}` : '';
  return cached(`${PREFIX}list:${qaId ?? 'all'}`, () => apiFetch<ApiReport[]>(`/reports${query}`), { signal });
}

export function createReport(input: ReportCreate, signal?: AbortSignal): Promise<ApiReport> {
  return apiFetch<ApiReport>('/reports', { method: 'POST', body: input, signal }).then((created) => {
    invalidate(PREFIX);
    return created;
  });
}
