/* ============================================================
   CNAS — "Utilisateurs" tab: accounts served by the admin API.

   Server-side list (search / role / status / pagination); every
   action goes through `/admin/users`. There is no delete button:
   an account is deactivated (the history is kept), which is what
   the backend enforces too.
   ============================================================ */

import { useEffect, useMemo, useState } from 'react';
import {
  Plus,
  Search,
  Pencil,
  KeyRound,
  UserX,
  UserCheck,
  Mail,
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
  Users,
} from 'lucide-react';
import { useI18n } from '@/config/I18nProvider';
import { useAuth } from '@/config/AuthProvider';
import { ROLES, initialsFromName, type Role } from '@/lib/auth';
import { ApiError } from '@/lib/api/client';
import {
  createAdminUser,
  listAdminUsers,
  patchAdminUser,
  resetAdminUserPassword,
  type AdminRole,
  type AdminUser,
} from '@/lib/api/admin-users';
import { Button } from '@/design/Button';
import { Input, Select } from '@/design/Input';
import { Badge } from '@/design/Badge';
import { Dialog } from '@/design/Dialog';
import { EmptyState } from '@/design/EmptyState';
import { toastSuccess, toastError } from '@/design/Toast';

const PAGE_SIZE = 15;

/** Backend role name ↔ front role (labels, colours, gradients below). */
const FRONT_TO_ROLE: Record<Role, AdminRole> = {
  agent: 'USER',
  supervisor: 'SUPERVISOR',
  admin: 'ADMIN',
};
const ROLE_TO_FRONT: Record<AdminRole, Role> = {
  USER: 'agent',
  SUPERVISOR: 'supervisor',
  ADMIN: 'admin',
};

const AVATAR_GRADIENT: Record<Role, string> = {
  agent: 'from-secondary-600 to-secondary-800',
  supervisor: 'from-accent-500 to-accent-700',
  admin: 'from-primary-600 to-primary-800',
};

const EMPTY_FORM = {
  name: '',
  email: '',
  password: '',
  role: 'agent' as Role,
};

/** "Amine Khelifi" → firstname "Amine" / lastname "Khelifi" (one word repeats). */
function splitName(name: string): { firstname: string; lastname: string } {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return { firstname: '', lastname: '' };
  if (parts.length === 1) return { firstname: parts[0], lastname: parts[0] };
  return { firstname: parts.slice(0, -1).join(' '), lastname: parts[parts.length - 1] };
}

function fullName(u: AdminUser): string {
  const full = `${u.firstname} ${u.lastname}`.trim();
  return full || u.email;
}

/**
 * API failure → i18n error code. The backend messages are English and not
 * contractual, so the console branches on the HTTP status only (the operation
 * disambiguates the two 409 conflicts: create = duplicate e-mail,
 * patch = last active admin).
 */
function errorCode(error: unknown, op: 'create' | 'patch' | 'reset'): string {
  const status = error instanceof ApiError ? error.status : 0;
  if (status === 409) return op === 'create' ? 'email-taken' : 'last-admin';
  if (status === 400) {
    if (op === 'reset') return 'weak-password';
    if (op === 'patch') return 'self';
    return 'invalid-input';
  }
  if (status === 404) return 'not-found';
  if (status === 403) return 'forbidden';
  return 'save-failed';
}

export function UsersTab() {
  const { t, lang, dir } = useI18n();
  const { user: currentUser } = useAuth();

  const roleLabel = (r: Role) => (lang === 'ar' ? ROLES[r].labelAr : ROLES[r].labelFr);
  const roleOptions = (['agent', 'supervisor', 'admin'] as Role[]).map((r) => ({
    value: r,
    label: roleLabel(r),
  }));
  const filterRoleOptions = [{ value: 'all', label: t('common.all') }, ...roleOptions];
  const statusOptions = [
    { value: 'all', label: t('common.all') },
    { value: 'active', label: t('admin.user-active') },
    { value: 'inactive', label: t('admin.user-inactive') },
  ];

  // --- Server-side list state ---
  const [items, setItems] = useState<AdminUser[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1); // 1-based for the UI
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<'all' | Role>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  // --- Dialogs ---
  const [dialogOpen, setDialogOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [formError, setFormError] = useState<string | null>(null);
  const [editing, setEditing] = useState<AdminUser | null>(null);
  const [editRole, setEditRole] = useState<Role>('agent');
  const [editError, setEditError] = useState<string | null>(null);
  const [resetting, setResetting] = useState<AdminUser | null>(null);
  const [newPassword, setNewPassword] = useState('');
  const [resetError, setResetError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Debounced search (same rhythm as the other paged screens).
  useEffect(() => {
    const id = window.setTimeout(() => setDebouncedSearch(search.trim()), 300);
    return () => window.clearTimeout(id);
  }, [search]);

  // Any filter change starts back at the first page.
  useEffect(() => {
    setPage(1);
  }, [debouncedSearch, roleFilter, statusFilter]);

  const params = useMemo(
    () => ({
      q: debouncedSearch || undefined,
      role: roleFilter === 'all' ? undefined : FRONT_TO_ROLE[roleFilter],
      active: statusFilter === 'all' ? undefined : statusFilter === 'active',
      page: page - 1,
      size: PAGE_SIZE,
    }),
    [debouncedSearch, roleFilter, statusFilter, page],
  );

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    setRefreshing(true);
    listAdminUsers(params, controller.signal)
      .then((res) => {
        if (!active) return;
        setItems(res.items);
        setTotal(res.total);
        setError(false);
      })
      .catch(() => {
        if (active && !controller.signal.aborted) setError(true);
      })
      .finally(() => {
        if (!active) return;
        setLoading(false);
        setRefreshing(false);
      });
    return () => {
      active = false;
      controller.abort();
    };
  }, [params, reloadKey]);

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  useEffect(() => {
    if (page > totalPages) setPage(totalPages);
  }, [page, totalPages]);

  const reload = () => setReloadKey((k) => k + 1);

  /** Error code → translated message (single place, FR/AR). */
  const errorLabel = (code: string): string => {
    switch (code) {
      case 'required':
        return t('admin.user-required');
      case 'email-taken':
        return t('admin.user-email-taken');
      case 'last-admin':
        return t('admin.user-last-admin');
      case 'self':
        return t('admin.user-self-guard');
      case 'weak-password':
        return t('admin.user-weak-password');
      case 'invalid-input':
        return t('admin.user-invalid-input');
      case 'not-found':
        return t('admin.user-not-found');
      case 'forbidden':
        return t('admin.user-forbidden');
      default:
        return t('admin.user-save-failed');
    }
  };

  const isSelf = (u: AdminUser) => String(u.id) === currentUser?.id;

  // --- Mutations ---

  const submitCreate = async () => {
    if (busy) return;
    setFormError(null);
    const name = form.name.trim();
    const email = form.email.trim();
    if (!name || !email || !form.password) {
      setFormError(errorLabel('required'));
      return;
    }
    setBusy(true);
    try {
      const { firstname, lastname } = splitName(name);
      await createAdminUser({
        firstname,
        lastname,
        email,
        password: form.password,
        role: FRONT_TO_ROLE[form.role],
      });
      toastSuccess(t('admin.user-created'));
      setDialogOpen(false);
      setForm(EMPTY_FORM);
      reload();
    } catch (err) {
      setFormError(errorLabel(errorCode(err, 'create')));
    } finally {
      setBusy(false);
    }
  };

  const submitEdit = async () => {
    if (!editing || busy) return;
    setEditError(null);
    // The backend refuses any self change: answer locally, no wasted call.
    if (isSelf(editing)) {
      setEditError(errorLabel('self'));
      return;
    }
    setBusy(true);
    try {
      await patchAdminUser(editing.id, { role: FRONT_TO_ROLE[editRole] });
      toastSuccess(t('admin.user-updated'));
      setEditing(null);
      reload();
    } catch (err) {
      setEditError(errorLabel(errorCode(err, 'patch')));
    } finally {
      setBusy(false);
    }
  };

  const toggleActive = async (u: AdminUser) => {
    if (busy || isSelf(u)) return;
    setBusy(true);
    try {
      await patchAdminUser(u.id, { active: !u.active });
      toastSuccess(t(u.active ? 'admin.user-deactivated' : 'admin.user-activated'));
      reload();
    } catch (err) {
      toastError(errorLabel(errorCode(err, 'patch')));
    } finally {
      setBusy(false);
    }
  };

  const submitReset = async () => {
    if (!resetting || busy) return;
    setResetError(null);
    setBusy(true);
    try {
      await resetAdminUserPassword(resetting.id, newPassword);
      toastSuccess(t('admin.user-password-reset'));
      setResetting(null);
      setNewPassword('');
    } catch (err) {
      setResetError(errorLabel(errorCode(err, 'reset')));
    } finally {
      setBusy(false);
    }
  };

  const rangeStart = total === 0 ? 0 : (page - 1) * PAGE_SIZE + 1;
  const rangeEnd = Math.min(page * PAGE_SIZE, total);
  const PrevChevron = dir === 'rtl' ? ChevronRight : ChevronLeft;
  const NextChevron = dir === 'rtl' ? ChevronLeft : ChevronRight;

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center gap-3">
        <div className="relative flex-1">
          <Search
            size={16}
            className="absolute start-3 top-1/2 -translate-y-1/2 text-neutral-400"
            aria-hidden="true"
          />
          <Input
            type="search"
            aria-label={t('admin.users-search')}
            placeholder={t('admin.users-search')}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="ps-9"
          />
        </div>
        <Select
          aria-label={t('admin.user-role')}
          value={roleFilter}
          onChange={(e) => setRoleFilter(e.target.value as 'all' | Role)}
          className="w-auto"
          options={filterRoleOptions}
        />
        <Select
          aria-label={t('admin.user-status')}
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as 'all' | 'active' | 'inactive')}
          className="w-auto"
          options={statusOptions}
        />
        <Button
          variant="primary"
          icon={<Plus size={16} />}
          onClick={() => {
            setForm(EMPTY_FORM);
            setFormError(null);
            setDialogOpen(true);
          }}
        >
          {t('admin.users-add')}
        </Button>
      </div>

      {/* Count announcement (mirrors the other paged screens). */}
      <p aria-live="polite" className="text-sm text-neutral-500">
        {t('admin.users-title')}
        <span className="ms-1.5 tnum text-neutral-400">({total})</span>
      </p>

      {/* States */}
      {loading && (
        <div className="space-y-2">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-20 rounded-lg cnas-skeleton" />
          ))}
        </div>
      )}

      {!loading && error && (
        <EmptyState
          icon={<AlertTriangle size={28} />}
          title={t('admin.users-load-error')}
          description={t('admin.user-save-failed')}
          action={
            <Button
              variant="outline"
              icon={<RefreshCw size={16} />}
              onClick={() => {
                setError(false);
                setLoading(true);
                reload();
              }}
            >
              {t('admin.users-retry')}
            </Button>
          }
        />
      )}

      {!loading && !error && items.length === 0 && (
        <EmptyState icon={<Users size={28} />} title={t('admin.users-empty')} />
      )}

      {!loading && !error && items.length > 0 && (
        <div className="space-y-3">
          <div
            className={`space-y-2 transition-opacity ${refreshing ? 'opacity-60' : ''}`}
            aria-busy={refreshing}
          >
            {items.map((u) => {
              const frontRole = ROLE_TO_FRONT[u.role];
              const meta = ROLES[frontRole];
              const self = isSelf(u);
              const displayName = fullName(u);
              const initials = initialsFromName(displayName);
              return (
                <div
                  key={u.id}
                  className="flex flex-col sm:flex-row sm:items-center gap-3 rounded-lg border border-neutral-200 bg-white p-4"
                >
                  <div
                    className={`h-10 w-10 shrink-0 rounded-full bg-gradient-to-br ${AVATAR_GRADIENT[frontRole]} text-white flex items-center justify-center text-sm font-semibold`}
                    aria-hidden="true"
                  >
                    {initials}
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-medium text-neutral-800">{displayName}</span>
                      <Badge color={meta.color} size="sm">
                        {roleLabel(frontRole)}
                      </Badge>
                      <Badge color={u.active ? 'success' : 'neutral'} size="sm">
                        {u.active ? t('admin.user-active') : t('admin.user-inactive')}
                      </Badge>
                      {self && (
                        <Badge color="primary" size="sm">
                          {t('admin.user-you')}
                        </Badge>
                      )}
                    </div>
                    <div className="flex items-center gap-1 text-xs text-neutral-500 mt-1">
                      <Mail size={12} className="shrink-0" aria-hidden="true" />
                      <span className="truncate">{u.email}</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        setEditing(u);
                        setEditRole(frontRole);
                        setEditError(null);
                      }}
                      aria-label={`${t('common.edit')} — ${displayName}`}
                      title={t('common.edit')}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-md text-neutral-500 hover:bg-neutral-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary-500 transition-colors"
                    >
                      <Pencil size={15} />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setResetting(u);
                        setNewPassword('');
                        setResetError(null);
                      }}
                      aria-label={`${t('admin.user-reset')} — ${displayName}`}
                      title={t('admin.user-reset')}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-md text-neutral-500 hover:bg-neutral-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary-500 transition-colors"
                    >
                      <KeyRound size={15} />
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleActive(u)}
                      disabled={busy || self}
                      aria-label={`${u.active ? t('admin.user-deactivate') : t('admin.user-activate')} — ${displayName}`}
                      title={self ? t('admin.user-self-guard') : u.active ? t('admin.user-deactivate') : t('admin.user-activate')}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-md text-neutral-500 hover:bg-neutral-100 disabled:opacity-40 disabled:cursor-not-allowed focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary-500 transition-colors"
                    >
                      {u.active ? <UserX size={15} /> : <UserCheck size={15} />}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Pagination */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <span className="text-xs text-neutral-500 tnum">
              {rangeStart}–{rangeEnd} / {total}
            </span>
            <div className="flex items-center gap-1">
              <span className="text-xs text-neutral-500 tnum me-1">
                {page} / {totalPages}
              </span>
              <button
                type="button"
                onClick={() => setPage(Math.max(1, page - 1))}
                disabled={page === 1}
                aria-label={t('common.previous')}
                className="inline-flex items-center justify-center w-8 h-8 rounded-md border border-neutral-200 text-neutral-600 hover:bg-neutral-50 disabled:opacity-40 disabled:cursor-not-allowed focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary-500 transition-colors"
              >
                <PrevChevron size={16} />
              </button>
              <button
                type="button"
                onClick={() => setPage(Math.min(totalPages, page + 1))}
                disabled={page >= totalPages}
                aria-label={t('common.next')}
                className="inline-flex items-center justify-center w-8 h-8 rounded-md border border-neutral-200 text-neutral-600 hover:bg-neutral-50 disabled:opacity-40 disabled:cursor-not-allowed focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary-500 transition-colors"
              >
                <NextChevron size={16} />
              </button>
            </div>
          </div>
        </div>
      )}

      <p className="text-xs text-neutral-500">{t('admin.users-hint')}</p>

      {/* Create dialog */}
      <Dialog
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        title={t('admin.user-new-title')}
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setDialogOpen(false)}>
              {t('common.cancel')}
            </Button>
            <Button variant="primary" onClick={submitCreate} disabled={busy}>
              {t('common.save')}
            </Button>
          </div>
        }
      >
        <div className="space-y-3">
          <Input
            label={t('admin.user-name')}
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            autoComplete="name"
          />
          <Input
            label={t('admin.user-email')}
            type="email"
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
            autoComplete="new-email"
          />
          <Input
            label={t('admin.user-password')}
            type="password"
            value={form.password}
            onChange={(e) => setForm({ ...form, password: e.target.value })}
            hint={t('admin.user-password-hint')}
            autoComplete="new-password"
          />
          <Select
            label={t('admin.user-role')}
            value={form.role}
            onChange={(e) => setForm({ ...form, role: e.target.value as Role })}
            options={roleOptions}
          />
          {formError && (
            <p role="alert" className="text-sm text-error-600">
              {formError}
            </p>
          )}
        </div>
      </Dialog>

      {/* Role dialog (the backend only allows a role change through PATCH) */}
      <Dialog
        open={editing !== null}
        onClose={() => setEditing(null)}
        title={t('admin.user-edit-title')}
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setEditing(null)}>
              {t('common.cancel')}
            </Button>
            <Button variant="primary" onClick={submitEdit} disabled={busy}>
              {t('common.save')}
            </Button>
          </div>
        }
      >
        {editing && (
          <div className="space-y-3">
            <p className="text-sm text-neutral-600">
              {fullName(editing)} — {editing.email}
            </p>
            <Select
              label={t('admin.user-role')}
              value={editRole}
              onChange={(e) => setEditRole(e.target.value as Role)}
              options={roleOptions}
            />
            {editError && (
              <p role="alert" className="text-sm text-error-600">
                {editError}
              </p>
            )}
          </div>
        )}
      </Dialog>

      {/* Password reset dialog */}
      <Dialog
        open={resetting !== null}
        onClose={() => setResetting(null)}
        title={t('admin.user-reset-title')}
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setResetting(null)}>
              {t('common.cancel')}
            </Button>
            <Button variant="primary" onClick={submitReset} disabled={busy}>
              {t('common.save')}
            </Button>
          </div>
        }
      >
        {resetting && (
          <div className="space-y-3">
            <p className="text-sm text-neutral-600">{resetting.email}</p>
            <Input
              label={t('admin.user-new-password')}
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              hint={t('admin.user-password-hint')}
              autoComplete="new-password"
            />
            {resetError && (
              <p role="alert" className="text-sm text-error-600">
                {resetError}
              </p>
            )}
          </div>
        )}
      </Dialog>
    </div>
  );
}
