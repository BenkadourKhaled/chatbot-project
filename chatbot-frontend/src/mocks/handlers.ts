/* ============================================================
   MSW handlers (dev / measurement only).

   Serves the same in-memory synthetic corpus as the payload measurement
   (`src/mocks/dataset.ts`, 50 000 questions / 2 000 Q/R) so the UI can be
   exercised and measured at the target volume without seeding PostgreSQL.

   This module is reachable ONLY through a dynamic import guarded by
   `VITE_MSW === 'on'` (see `main.tsx`), so it never reaches a production
   bundle. Writes are applied to the in-memory rows: the harness is
   self-contained (no backend required) and coherent within a session.

   Deliberately no artificial latency: the network profile is imposed by the
   browser's throttling (Slow 4G + 4x CPU), not by the mock.
   ============================================================ */

import { http, HttpResponse } from 'msw';
import type { ApiReport } from '@/lib/api/reports';
import type { QAPair, Question } from '@/lib/api/types';
import type { AdminRole, AdminUser } from '@/lib/api/admin-users';
import type { AdminCategory } from '@/lib/api/admin-categories';
import { getQaPairs, getQuestions, getReports } from './dataset';
import {
  qaList,
  qaStats,
  questionCoverage,
  questionStats,
  questionsList,
  reportsList,
  searchQa,
  searchQaFull,
  searchQuestions,
  searchQuestionsFull,
} from './payloads';

const API = '/api/v1';

/** Same accounts as the seeded database, so the dev flow is unchanged. */
const ACCOUNTS: Array<{ email: string; password: string; roles: string[] }> = [
  { email: 'agent@demo.example', password: 'agent123', roles: ['ROLE_USER'] },
  { email: 'agent2@demo.example', password: 'agent123', roles: ['ROLE_USER'] },
  { email: 'superviseur@demo.example', password: 'super123', roles: ['ROLE_SUPERVISOR', 'ROLE_USER'] },
  { email: 'superviseur2@demo.example', password: 'super123', roles: ['ROLE_SUPERVISOR', 'ROLE_USER'] },
  { email: 'admin@demo.example', password: 'admin123', roles: ['ROLE_ADMIN', 'ROLE_USER'] },
  { email: 'admin2@demo.example', password: 'admin123', roles: ['ROLE_ADMIN', 'ROLE_USER'] },
];

function authPayload(email: string, roles: string[]) {
  const index = ACCOUNTS.findIndex((a) => a.email === email);
  return {
    id: index >= 0 ? index + 1 : 99,
    email,
    roles,
    access_token: `mock-access-token.${index + 1}`,
    refresh_token: `mock-refresh-token.${index + 1}`,
    token_type: 'Bearer',
  };
}

function numberParam(params: URLSearchParams, key: string): number | undefined {
  const raw = params.get(key);
  if (raw === null) return undefined;
  const parsed = Number(raw);
  return Number.isFinite(parsed) ? parsed : undefined;
}

/** Read the search filters shared by the question endpoints. */
function questionParams(url: URL) {
  return {
    page: numberParam(url.searchParams, 'page'),
    size: numberParam(url.searchParams, 'size'),
    sort: (url.searchParams.get('sort') ?? undefined) as 'volume' | 'created' | 'label' | undefined,
    dir: (url.searchParams.get('dir') ?? undefined) as 'asc' | 'desc' | undefined,
    q: url.searchParams.get('q') ?? undefined,
    status: url.searchParams.get('status') ?? undefined,
    category: url.searchParams.get('category') ?? undefined,
    createdFrom: url.searchParams.get('createdFrom') ?? undefined,
    createdTo: url.searchParams.get('createdTo') ?? undefined,
    issue: (url.searchParams.get('issue') ?? undefined) as
      | 'no-category'
      | 'no-arabic'
      | 'to-review'
      | 'duplicates'
      | undefined,
    mine: url.searchParams.get('mine') === 'true',
    volumeFrom: numberParam(url.searchParams, 'volumeFrom'),
  };
}

function qaParams(url: URL) {
  return {
    page: numberParam(url.searchParams, 'page'),
    size: numberParam(url.searchParams, 'size'),
    q: url.searchParams.get('q') ?? undefined,
    status: url.searchParams.get('status') ?? undefined,
    category: url.searchParams.get('category') ?? undefined,
    dir: (url.searchParams.get('dir') ?? undefined) as 'asc' | 'desc' | undefined,
    sort: (url.searchParams.get('sort') ?? undefined) as 'recent' | 'alpha' | undefined,
    lang: url.searchParams.get('lang') ?? undefined,
    publishedFrom: url.searchParams.get('publishedFrom') ?? undefined,
  };
}

function uid(): string {
  return crypto.randomUUID();
}

function nowIso(): string {
  return new Date().toISOString();
}

/** Accounts of the admin console: ids mirror ACCOUNTS (1-based index). */
const adminUsers: AdminUser[] = [
  { id: 1, firstname: 'Amine', lastname: 'Khelifi', email: 'agent@demo.example', role: 'USER', active: true },
  { id: 2, firstname: 'Nabil', lastname: 'Hamdi', email: 'agent2@demo.example', role: 'USER', active: true },
  { id: 3, firstname: 'Yasmine', lastname: 'Boudali', email: 'superviseur@demo.example', role: 'SUPERVISOR', active: true },
  { id: 4, firstname: 'Salima', lastname: 'Merabet', email: 'superviseur2@demo.example', role: 'SUPERVISOR', active: true },
  { id: 5, firstname: 'Karim', lastname: 'Meziane', email: 'admin@demo.example', role: 'ADMIN', active: true },
  { id: 6, firstname: 'Rachid', lastname: 'Belkacem', email: 'admin2@demo.example', role: 'ADMIN', active: true },
];
let adminUserIdSeq = 100;

/** Same 10 categories as `DataInitializer` on the backend (idempotent seed). */
const adminCategories: AdminCategory[] = [
  mkCategory(1, 'comptes', 'Comptes & accès', 'الحسابات والوصول', 'primary', 'UserPlus', 0),
  mkCategory(2, 'facturation', 'Facturation', 'الفوترة', 'secondary', 'Receipt', 1),
  mkCategory(3, 'paiements', 'Paiements', 'المدفوعات', 'accent', 'HandCoins', 2),
  mkCategory(4, 'commandes', 'Commandes', 'الطلبات', 'success', 'ClipboardList', 3),
  mkCategory(5, 'contrats', 'Contrats & abonnements', 'العقود والاشتراكات', 'primary', 'FileText', 4),
  mkCategory(6, 'support', 'Support technique', 'الدعم الفني', 'error', 'Wrench', 5),
  mkCategory(7, 'services-en-ligne', 'Services en ligne', 'الخدمات عبر الإنترنت', 'primary', 'MonitorSmartphone', 6),
  mkCategory(8, 'rendez-vous', 'Rendez-vous', 'المواعيد', 'success', 'CalendarDays', 7),
  mkCategory(9, 'reclamations', 'Réclamations', 'الشكاوى والتظلمات', 'accent', 'Scale', 8),
  mkCategory(10, 'infos-generales', 'Informations générales', 'معلومات عامة', 'neutral', 'Info', 9),
];
let adminCategoryIdSeq = 100;

function mkCategory(
  id: number,
  code: string,
  labelFr: string,
  labelAr: string,
  color: string,
  icon: string,
  sortOrder: number,
): AdminCategory {
  const now = nowIso();
  return { id, code, labelFr, labelAr, color, icon, active: true, sortOrder, createdAt: now, updatedAt: now };
}

const VALID_CATEGORY_COLORS = [
  'primary', 'secondary', 'accent', 'success', 'warning', 'error', 'neutral',
];
const CATEGORY_CODE_SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;

/** Same rule as `StrongPasswordValidator` on the backend. */
const STRONG_PASSWORD = /^(?=.*\d)(?=.*[a-z])(?=.*[A-Z])(?=.*[@#$%^&+=!*()]).{8,}$/;
const VALID_ROLES: AdminRole[] = ['USER', 'SUPERVISOR', 'ADMIN'];

/** `mock-access-token.<id>` lets the guards below mirror the real API. */
function tokenUserId(auth: string | null): number | null {
  const match = /^Bearer mock-access-token\.(\d+)$/.exec(auth ?? '');
  return match ? Number(match[1]) : null;
}

export const handlers = [
  /* ---------- auth ---------- */

  http.post(`${API}/auth/authenticate`, async ({ request }) => {
    const body = (await request.json()) as { email?: string; password?: string };
    const email = (body.email ?? '').trim().toLowerCase();
    const account = ACCOUNTS.find((a) => a.email === email && a.password === body.password);
    if (!account) {
      return HttpResponse.json({ message: 'Bad credentials' }, { status: 401 });
    }
    return HttpResponse.json(authPayload(account.email, account.roles));
  }),

  http.post(`${API}/auth/refresh-token`, async ({ request }) => {
    const body = (await request.json()) as { refreshToken?: string };
    const index = Number((body.refreshToken ?? '').split('.').pop());
    const account = Number.isFinite(index) ? ACCOUNTS[index - 1] : undefined;
    if (!account) {
      return HttpResponse.json({ message: 'Invalid refresh token' }, { status: 401 });
    }
    const payload = authPayload(account.email, account.roles);
    return HttpResponse.json({ access_token: payload.access_token, refresh_token: payload.refresh_token });
  }),

  http.post(`${API}/auth/logout`, () => new HttpResponse(null, { status: 200 })),

  /* ---------- questions (paged contract) ---------- */

  http.get(`${API}/questions/search`, ({ request }) => {
    const url = new URL(request.url);
    const params = questionParams(url);
    return HttpResponse.json(
      url.searchParams.get('fields') === 'full' ? searchQuestionsFull(params) : searchQuestions(params)
    );
  }),

  http.get(`${API}/questions/stats`, () => HttpResponse.json(questionStats())),

  /* Coverage route MUST sit before `/questions/:id` — otherwise MSW matches
     the parametrised route first and eats `coverage` as an id. */
  http.get(`${API}/questions/coverage`, ({ request }) => {
    const raw = new URL(request.url).searchParams.get('ids') ?? '';
    const ids = raw.split(',').map((s) => s.trim()).filter(Boolean);
    if (ids.length === 0) {
      return HttpResponse.json({ message: 'ids is required' }, { status: 400 });
    }
    return HttpResponse.json(questionCoverage(ids));
  }),

  /* ---------- questions (legacy, unpaged) ---------- */

  http.get(`${API}/questions`, ({ request }) => {
    const sort = new URL(request.url).searchParams.get('sort') === 'created' ? 'created' : 'volume';
    return HttpResponse.json(questionsList(sort));
  }),

  http.get(`${API}/questions/:id`, ({ params }) => {
    const row = getQuestions().find((q) => q.id === params.id);
    if (!row) return HttpResponse.json({ message: 'Question not found' }, { status: 404 });
    return HttpResponse.json(row);
  }),

  http.post(`${API}/questions`, async ({ request }) => {
    const input = (await request.json()) as Partial<Question>;
    const created: Question = {
      id: uid(),
      label: input.label ?? '',
      category: input.category ?? null,
      formulation_fr: input.formulation_fr ?? null,
      formulation_ar: input.formulation_ar ?? null,
      formulation_darija: input.formulation_darija ?? null,
      guichet_response: input.guichet_response ?? null,
      volume: input.volume ?? 1,
      status: input.status ?? 'NEW',
      agent_name: input.agent_name ?? 'Agent 1',
      wilaya: input.wilaya ?? '',
      agency: input.agency ?? '',
      created_at: nowIso(),
      updated_at: nowIso(),
    };
    getQuestions().unshift(created);
    return HttpResponse.json(created, { status: 201 });
  }),

  http.patch(`${API}/questions/:id`, async ({ params, request }) => {
    const patch = (await request.json()) as Partial<Question>;
    const row = getQuestions().find((q) => q.id === params.id);
    if (!row) return HttpResponse.json({ message: 'Question not found' }, { status: 404 });
    if (patch.status !== undefined) row.status = patch.status;
    if (patch.category !== undefined) row.category = patch.category;
    if (patch.volume !== undefined) row.volume = patch.volume;
    row.updated_at = nowIso();
    return HttpResponse.json(row);
  }),

  http.delete(`${API}/questions/:id`, ({ params }) => {
    const rows = getQuestions();
    const index = rows.findIndex((q) => q.id === params.id);
    if (index >= 0) rows.splice(index, 1);
    return new HttpResponse(null, { status: 204 });
  }),

  /* ---------- Q/R ---------- */

  // Before `/:id`, otherwise "search" would be read as an id.
  http.get(`${API}/qa/search`, ({ request }) => {
    const url = new URL(request.url);
    const params = qaParams(url);
    return HttpResponse.json(
      url.searchParams.get('fields') === 'full' ? searchQaFull(params) : searchQa(params)
    );
  }),

  http.get(`${API}/qa/stats`, () => HttpResponse.json(qaStats())),

  http.get(`${API}/qa/:id`, ({ params }) => {
    const row = getQaPairs().find((qa) => qa.id === params.id);
    if (!row) return HttpResponse.json({ message: 'Q/R not found' }, { status: 404 });
    return HttpResponse.json(row);
  }),

  http.get(`${API}/qa`, ({ request }) => {
    const status = new URL(request.url).searchParams.get('status') ?? undefined;
    return HttpResponse.json(qaList(status));
  }),

  http.post(`${API}/qa`, async ({ request }) => {
    const input = (await request.json()) as Partial<QAPair>;
    const created: QAPair = {
      id: uid(),
      ref_question_fr: input.ref_question_fr ?? '',
      ref_question_ar: input.ref_question_ar ?? null,
      variants: input.variants ?? [],
      official_answer: input.official_answer ?? null,
      legal_reference: input.legal_reference ?? null,
      teleservice_link: input.teleservice_link ?? null,
      category: input.category ?? null,
      status: input.status ?? 'draft',
      source_question_ids: input.source_question_ids ?? [],
      created_at: nowIso(),
      updated_at: nowIso(),
    };
    getQaPairs().unshift(created);
    return HttpResponse.json(created, { status: 201 });
  }),

  http.put(`${API}/qa/:id`, async ({ params, request }) => {
    const input = (await request.json()) as Partial<QAPair>;
    const row = getQaPairs().find((qa) => qa.id === params.id);
    if (!row) return HttpResponse.json({ message: 'Q/R not found' }, { status: 404 });
    Object.assign(row, input, { id: row.id, created_at: row.created_at, updated_at: nowIso() });
    return HttpResponse.json(row);
  }),

  /* ---------- reports ---------- */

  http.get(`${API}/reports`, ({ request }) => {
    const qaId = new URL(request.url).searchParams.get('qa_id') ?? undefined;
    return HttpResponse.json(reportsList(qaId));
  }),

  http.post(`${API}/reports`, async ({ request }) => {
    const input = (await request.json()) as Partial<ApiReport> & { qa_id?: string };
    const created: ApiReport = {
      id: uid(),
      qa_id: input.qa_id ?? null,
      reason: input.reason ?? 'other',
      comment: input.comment ?? null,
      // Never a real identity: the harness stores an opaque reference only.
      reporter_ref: null,
      status: 'open',
      created_at: nowIso(),
    };
    getReports().unshift(created);
    return HttpResponse.json(created, { status: 201 });
  }),

  /* ---------- Administration of user accounts (phase 2.2) ---------- */

  http.get(`${API}/admin/users`, ({ request }) => {
    const url = new URL(request.url);
    const q = (url.searchParams.get('q') ?? '').trim().toLowerCase();
    const role = url.searchParams.get('role');
    const active = url.searchParams.get('active');
    const page = numberParam(url.searchParams, 'page') ?? 0;
    const size = numberParam(url.searchParams, 'size') ?? 20;
    const filtered = adminUsers
      .filter((u) => (role === null ? true : u.role === role))
      .filter((u) => (active === null ? true : u.active === (active === 'true')))
      .filter((u) =>
        q === ''
          ? true
          : (u.firstname + ' ' + u.lastname + ' ' + u.email).toLowerCase().includes(q),
      )
      .sort(
        (a, b) =>
          a.lastname.localeCompare(b.lastname) ||
          a.firstname.localeCompare(b.firstname) ||
          a.id - b.id,
      );
    const start = page * size;
    return HttpResponse.json({
      items: filtered.slice(start, start + size),
      total: filtered.length,
      page,
      size,
    });
  }),

  http.post(`${API}/admin/users`, async ({ request }) => {
    const body = (await request.json()) as Partial<AdminUser> & { password?: string };
    const firstname = (body.firstname ?? '').trim();
    const lastname = (body.lastname ?? '').trim();
    const email = (body.email ?? '').trim().toLowerCase();
    const role = (body.role ?? '').trim();
    const password = body.password ?? '';
    if (!firstname || !lastname || !email || !password) {
      return HttpResponse.json({ message: 'Missing required fields.' }, { status: 400 });
    }
    if (!VALID_ROLES.includes(role as AdminRole)) {
      return HttpResponse.json({ message: 'Unknown role: ' + role }, { status: 400 });
    }
    if (!STRONG_PASSWORD.test(password)) {
      return HttpResponse.json({ message: 'Weak password.' }, { status: 400 });
    }
    if (adminUsers.some((u) => u.email === email)) {
      return HttpResponse.json(
        { message: 'An account with this email already exists.' },
        { status: 409 },
      );
    }
    const created: AdminUser = {
      id: adminUserIdSeq++,
      firstname,
      lastname,
      email,
      role: role as AdminRole,
      active: true,
    };
    adminUsers.push(created);
    return HttpResponse.json(created, { status: 201 });
  }),

  http.patch(`${API}/admin/users/:id`, async ({ params, request }) => {
    const body = (await request.json()) as { role?: string; active?: boolean };
    const roleProvided = typeof body.role === 'string' && body.role.trim() !== '';
    if (!roleProvided && body.active === undefined) {
      return HttpResponse.json({ message: 'Nothing to update.' }, { status: 400 });
    }
    const id = Number(params.id);
    const row = adminUsers.find((u) => u.id === id);
    if (!row) {
      return HttpResponse.json(
        { message: 'No account with id ' + params.id + '.' },
        { status: 404 },
      );
    }
    const caller = tokenUserId(request.headers.get('authorization'));
    if (caller === id) {
      if (roleProvided) {
        return HttpResponse.json(
          { message: 'You cannot change your own role.' },
          { status: 400 },
        );
      }
      if (body.active === false) {
        return HttpResponse.json(
          { message: 'You cannot deactivate your own account.' },
          { status: 400 },
        );
      }
    }
    if (roleProvided && !VALID_ROLES.includes(body.role as AdminRole)) {
      return HttpResponse.json({ message: 'Unknown role: ' + body.role }, { status: 400 });
    }
    const becomesInactive = body.active === false;
    const leavesAdmin = roleProvided && body.role !== 'ADMIN';
    if ((becomesInactive || leavesAdmin) && row.role === 'ADMIN' && row.active) {
      const others = adminUsers.filter(
        (u) => u.id !== id && u.role === 'ADMIN' && u.active,
      );
      if (others.length === 0) {
        return HttpResponse.json(
          { message: 'At least one active administrator must remain.' },
          { status: 409 },
        );
      }
    }
    if (roleProvided) row.role = body.role as AdminRole;
    if (body.active !== undefined) row.active = body.active;
    return HttpResponse.json(row);
  }),

  http.post(`${API}/admin/users/:id/password`, async ({ params, request }) => {
    const id = Number(params.id);
    const row = adminUsers.find((u) => u.id === id);
    if (!row) {
      return HttpResponse.json(
        { message: 'No account with id ' + params.id + '.' },
        { status: 404 },
      );
    }
    const body = (await request.json()) as { password?: string };
    if (!body.password || !STRONG_PASSWORD.test(body.password)) {
      return HttpResponse.json({ message: 'Weak password.' }, { status: 400 });
    }
    return new HttpResponse(null, { status: 204 });
  }),

  /* ---------- Administration of categories (phase 2.4) ---------- */

  http.get(`${API}/admin/categories`, () => {
    const active = adminCategories
      .filter((c) => c.active)
      .sort((a, b) => a.sortOrder - b.sortOrder || a.id - b.id);
    return HttpResponse.json(active);
  }),

  http.get(`${API}/admin/categories/search`, ({ request }) => {
    const url = new URL(request.url);
    const q = (url.searchParams.get('q') ?? '').trim().toLowerCase();
    const active = url.searchParams.get('active');
    const page = numberParam(url.searchParams, 'page') ?? 0;
    const size = numberParam(url.searchParams, 'size') ?? 50;
    const filtered = adminCategories
      .filter((c) => (active === null ? true : c.active === (active === 'true')))
      .filter((c) =>
        q === ''
          ? true
          : (c.code + ' ' + c.labelFr + ' ' + c.labelAr).toLowerCase().includes(q),
      )
      .sort((a, b) => a.sortOrder - b.sortOrder || a.id - b.id);
    const start = page * size;
    return HttpResponse.json({
      items: filtered.slice(start, start + size),
      total: filtered.length,
      page,
      size,
    });
  }),

  http.post(`${API}/admin/categories`, async ({ request }) => {
    const body = (await request.json()) as Partial<AdminCategory>;
    const code = (body.code ?? '').trim().toLowerCase();
    const labelFr = (body.labelFr ?? '').trim();
    const labelAr = (body.labelAr ?? '').trim();
    const color = (body.color ?? '').trim();
    const icon = (body.icon ?? '').trim();
    if (!code || !labelFr || !labelAr || !color || !icon) {
      return HttpResponse.json({ message: 'Missing required fields.' }, { status: 400 });
    }
    if (!CATEGORY_CODE_SLUG.test(code)) {
      return HttpResponse.json({ message: 'Invalid code slug.' }, { status: 400 });
    }
    if (!VALID_CATEGORY_COLORS.includes(color)) {
      return HttpResponse.json({ message: 'Unknown color: ' + color }, { status: 400 });
    }
    if (adminCategories.some((c) => c.code === code)) {
      return HttpResponse.json(
        { message: 'A category with this code already exists.' },
        { status: 409 },
      );
    }
    const created = mkCategory(
      adminCategoryIdSeq++,
      code,
      labelFr,
      labelAr,
      color,
      icon,
      typeof body.sortOrder === 'number' ? body.sortOrder : 0,
    );
    adminCategories.push(created);
    return HttpResponse.json(created, { status: 201 });
  }),

  http.patch(`${API}/admin/categories/:id`, async ({ params, request }) => {
    const body = (await request.json()) as Partial<AdminCategory>;
    const patch = Object.fromEntries(
      Object.entries(body).filter(([, v]) => v !== undefined && v !== null),
    );
    if (Object.keys(patch).length === 0) {
      return HttpResponse.json({ message: 'Nothing to update.' }, { status: 400 });
    }
    if (patch.color !== undefined && !VALID_CATEGORY_COLORS.includes(patch.color as string)) {
      return HttpResponse.json({ message: 'Unknown color: ' + patch.color }, { status: 400 });
    }
    const row = adminCategories.find((c) => c.id === Number(params.id));
    if (!row) {
      return HttpResponse.json(
        { message: 'No category with id ' + params.id + '.' },
        { status: 404 },
      );
    }
    // `code` is immutable: referenced by existing questions, never patched.
    if (patch.labelFr !== undefined) row.labelFr = String(patch.labelFr).trim();
    if (patch.labelAr !== undefined) row.labelAr = String(patch.labelAr).trim();
    if (patch.color !== undefined) row.color = String(patch.color);
    if (patch.icon !== undefined) row.icon = String(patch.icon);
    if (patch.active !== undefined) row.active = Boolean(patch.active);
    if (typeof patch.sortOrder === 'number') row.sortOrder = patch.sortOrder;
    row.updatedAt = nowIso();
    return HttpResponse.json(row);
  }),

  http.delete(`${API}/admin/categories/:id`, ({ params }) => {
    const row = adminCategories.find((c) => c.id === Number(params.id));
    if (!row) {
      return HttpResponse.json(
        { message: 'No category with id ' + params.id + '.' },
        { status: 404 },
      );
    }
    row.active = false;
    row.updatedAt = nowIso();
    return new HttpResponse(null, { status: 204 });
  }),
];
