/* ============================================================
   CNAS — "Catégories" tab: categories served by the admin API.

   Server-side list (search / active filter / pagination); every
   action goes through `/admin/categories`. Deletion is a soft
   delete (deactivate) so existing questions keep their text.
   ============================================================ */

import { useEffect, useMemo, useState } from 'react';
import {
  Plus,
  Search,
  Pencil,
  Trash2,
  Power,
  PowerOff,
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
  Tag,
} from 'lucide-react';
import { useI18n } from '@/config/I18nProvider';
import { ApiError } from '@/lib/api/client';
import {
  createAdminCategory,
  deactivateAdminCategory,
  listAdminCategories,
  patchAdminCategory,
  type AdminCategory,
} from '@/lib/api/admin-categories';
import { getIcon } from '@/lib/icons';
import { Button } from '@/design/Button';
import { Input, Select } from '@/design/Input';
import { Badge } from '@/design/Badge';
import { Dialog } from '@/design/Dialog';
import { EmptyState } from '@/design/EmptyState';
import { toastSuccess, toastError } from '@/design/Toast';

const PAGE_SIZE = 15;

const COLOR_OPTIONS = [
  { value: 'primary', label: 'Primaire' },
  { value: 'secondary', label: 'Secondaire' },
  { value: 'accent', label: 'Accent' },
  { value: 'success', label: 'Succès' },
  { value: 'warning', label: 'Avertissement' },
  { value: 'error', label: 'Erreur' },
  { value: 'neutral', label: 'Neutre' },
];

const ICON_GROUPS: ReadonlyArray<{
  label: string;
  options: ReadonlyArray<{ value: string; label: string }>;
}> = [
  {
    label: 'Documents & dossiers',
    options: [
      { value: 'File', label: 'Fichier' },
      { value: 'FileText', label: 'Document' },
      { value: 'FilePlus', label: 'Nouveau document' },
      { value: 'FileCheck', label: 'Document validé' },
      { value: 'Folder', label: 'Dossier' },
      { value: 'FolderOpen', label: 'Dossier ouvert' },
      { value: 'Archive', label: 'Archives' },
      { value: 'Inbox', label: 'Boîte de réception' },
      { value: 'ClipboardList', label: 'Liste' },
      { value: 'ClipboardCheck', label: 'Checklist' },
      { value: 'BookOpen', label: 'Livre' },
      { value: 'Bookmark', label: 'Marque-page' },
      { value: 'Paperclip', label: 'Trombone' },
      { value: 'Stamp', label: 'Timbre / cachet' },
      { value: 'Link', label: 'Lien' },
    ],
  },
  {
    label: 'Personnes & organisation',
    options: [
      { value: 'User', label: 'Utilisateur' },
      { value: 'Users', label: 'Utilisateurs' },
      { value: 'UserPlus', label: 'Ajouter un utilisateur' },
      { value: 'UserCheck', label: 'Utilisateur actif' },
      { value: 'UserX', label: 'Utilisateur désactivé' },
      { value: 'Baby', label: 'Enfant / allocation' },
      { value: 'Building', label: 'Bâtiment' },
      { value: 'Building2', label: 'Agence / organisme' },
      { value: 'IdCard', label: "Carte d'assuré / identité" },
      { value: 'Home', label: 'Accueil / domicile' },
      { value: 'Briefcase', label: 'Dossier professionnel' },
    ],
  },
  {
    label: 'Argent & avantages',
    options: [
      { value: 'Banknote', label: 'Billets' },
      { value: 'Calculator', label: 'Calculateur' },
      { value: 'Coins', label: 'Pièces' },
      { value: 'CreditCard', label: 'Carte bancaire' },
      { value: 'PiggyBank', label: 'Épargne' },
      { value: 'Receipt', label: 'Reçu / facture' },
      { value: 'HandCoins', label: 'Remboursement' },
      { value: 'Wallet', label: 'Portefeuille' },
    ],
  },
  {
    label: 'Temps & calendrier',
    options: [
      { value: 'Calendar', label: 'Calendrier' },
      { value: 'CalendarDays', label: 'Jours / échéances' },
      { value: 'Clock', label: 'Horloge / délai' },
      { value: 'History', label: 'Historique' },
    ],
  },
  {
    label: 'Statut & alertes',
    options: [
      { value: 'AlertCircle', label: 'Alerte' },
      { value: 'AlertTriangle', label: 'Avertissement' },
      { value: 'BadgeCheck', label: 'Certifié' },
      { value: 'CheckCircle', label: 'Valide' },
      { value: 'CheckCircle2', label: 'Validé (2)' },
      { value: 'HelpCircle', label: 'Aide / question' },
      { value: 'Info', label: 'Information' },
      { value: 'Pause', label: 'En attente' },
      { value: 'Shield', label: 'Bouclier' },
      { value: 'ShieldCheck', label: 'Sécurité validée' },
      { value: 'HardHat', label: 'Sécurité au travail' },
      { value: 'HeartPulse', label: 'Santé / accident' },
      { value: 'Star', label: 'Favori / important' },
      { value: 'Flag', label: 'Signal / drapeau' },
      { value: 'Tag', label: 'Étiquette' },
      { value: 'Hash', label: 'Identifiant' },
      { value: 'XCircle', label: 'Annulé / refusé' },
    ],
  },
  {
    label: 'Communication',
    options: [
      { value: 'Bell', label: 'Notification' },
      { value: 'Mail', label: 'E-mail' },
      { value: 'MessageCircle', label: 'Message' },
      { value: 'MessageSquare', label: 'Commentaire' },
      { value: 'Phone', label: 'Téléphone' },
      { value: 'Send', label: 'Envoyer' },
    ],
  },
  {
    label: 'Sécurité & réglages',
    options: [
      { value: 'Lock', label: 'Verrouillé' },
      { value: 'Unlock', label: 'Déverrouillé' },
      { value: 'Settings', label: 'Paramètres' },
      { value: 'Wrench', label: 'Outil' },
      { value: 'Hammer', label: 'Marteau' },
    ],
  },
  {
    label: 'Divers',
    options: [
      { value: 'ArrowDown', label: 'Flèche bas' },
      { value: 'ArrowLeft', label: 'Flèche gauche' },
      { value: 'ArrowRight', label: 'Flèche droite' },
      { value: 'ArrowUp', label: 'Flèche haut' },
      { value: 'Download', label: 'Télécharger' },
      { value: 'ExternalLink', label: 'Lien externe' },
      { value: 'Eye', label: 'Visible' },
      { value: 'EyeOff', label: 'Masqué' },
      { value: 'Filter', label: 'Filtre' },
      { value: 'Minus', label: 'Moins' },
      { value: 'Plus', label: 'Plus' },
      { value: 'Printer', label: 'Imprimer' },
      { value: 'RefreshCw', label: 'Actualiser' },
      { value: 'RotateCcw', label: 'Réinitialiser' },
      { value: 'Search', label: 'Rechercher' },
      { value: 'Trash2', label: 'Corbeille' },
      { value: 'Upload', label: 'Téléverser' },
      { value: 'Edit', label: 'Éditer' },
      { value: 'Globe', label: 'Monde / multilingue' },
      { value: 'Laptop', label: 'Ordinateur portable' },
      { value: 'Monitor', label: 'Écran' },
      { value: 'Scale', label: 'Balance / justice' },
      { value: 'Smartphone', label: 'Mobile' },
      { value: 'MonitorSmartphone', label: 'Services multi-écrans' },
    ],
  },
];

const EMPTY_FORM = {
  code: '',
  labelFr: '',
  labelAr: '',
  color: 'primary',
  icon: 'Tag',
  sortOrder: 0,
};

/**
 * API failure → i18n error code. The backend messages are English and not
 * contractual, so the console branches on the HTTP status only.
 */
function errorCode(error: unknown): string {
  const status = error instanceof ApiError ? error.status : 0;
  if (status === 409) return 'code-taken';
  if (status === 400) return 'invalid-input';
  if (status === 404) return 'not-found';
  if (status === 403) return 'forbidden';
  return 'save-failed';
}

/** Auto-generate a slug from the French label (user can override). */
function slugify(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

export function CategoriesTab() {
  const { t, lang, dir } = useI18n();

  // --- Server-side list state ---
  const [items, setItems] = useState<AdminCategory[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1); // 1-based for the UI
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  // --- Dialogs ---
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<AdminCategory | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [deleting, setDeleting] = useState<AdminCategory | null>(null);

  // Debounced search (same rhythm as the other paged screens).
  useEffect(() => {
    const id = window.setTimeout(() => setDebouncedSearch(search.trim()), 300);
    return () => window.clearTimeout(id);
  }, [search]);

  // Any filter change starts back at the first page.
  useEffect(() => {
    setPage(1);
  }, [debouncedSearch, statusFilter]);

  const params = useMemo(
    () => ({
      q: debouncedSearch || undefined,
      active: statusFilter === 'all' ? undefined : statusFilter === 'active',
      page: page - 1,
      size: PAGE_SIZE,
    }),
    [debouncedSearch, statusFilter, page],
  );

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    setRefreshing(true);
    listAdminCategories(params, controller.signal)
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
      case 'code-taken':
        return t('admin.category-code-taken');
      case 'invalid-input':
        return t('admin.category-invalid-input');
      case 'not-found':
        return t('admin.category-not-found');
      case 'forbidden':
        return t('admin.category-forbidden');
      default:
        return t('admin.category-save-failed');
    }
  };

  // --- Dialog helpers ---

  const openAdd = () => {
    setEditing(null);
    setForm(EMPTY_FORM);
    setFormError(null);
    setDialogOpen(true);
  };

  const openEdit = (cat: AdminCategory) => {
    setEditing(cat);
    setForm({
      code: cat.code,
      labelFr: cat.labelFr,
      labelAr: cat.labelAr,
      color: cat.color,
      icon: cat.icon,
      sortOrder: cat.sortOrder,
    });
    setFormError(null);
    setDialogOpen(true);
  };

  const closeDialog = () => {
    setDialogOpen(false);
    setEditing(null);
    setFormError(null);
  };

  // --- Mutations ---

  const submitCreate = async () => {
    if (busy) return;
    setFormError(null);
    const code = form.code.trim() || slugify(form.labelFr);
    const labelFr = form.labelFr.trim();
    const labelAr = form.labelAr.trim();
    if (!code || !labelFr || !labelAr) {
      setFormError(t('admin.category-name-required'));
      return;
    }
    setBusy(true);
    try {
      await createAdminCategory({
        code,
        labelFr,
        labelAr,
        color: form.color,
        icon: form.icon,
        sortOrder: form.sortOrder,
      });
      toastSuccess(t('admin.category-created'));
      closeDialog();
      reload();
    } catch (err) {
      setFormError(errorLabel(errorCode(err)));
    } finally {
      setBusy(false);
    }
  };

  const submitEdit = async () => {
    if (!editing || busy) return;
    setFormError(null);
    const labelFr = form.labelFr.trim();
    const labelAr = form.labelAr.trim();
    if (!labelFr || !labelAr) {
      setFormError(t('admin.category-name-required'));
      return;
    }
    setBusy(true);
    try {
      await patchAdminCategory(editing.id, {
        labelFr,
        labelAr,
        color: form.color,
        icon: form.icon,
        sortOrder: form.sortOrder,
      });
      toastSuccess(t('admin.category-updated'));
      closeDialog();
      reload();
    } catch (err) {
      setFormError(errorLabel(errorCode(err)));
    } finally {
      setBusy(false);
    }
  };

  const toggleActive = async (cat: AdminCategory) => {
    if (busy) return;
    setBusy(true);
    try {
      await patchAdminCategory(cat.id, { active: !cat.active });
      toastSuccess(t(cat.active ? 'admin.category-deactivated' : 'admin.category-activated'));
      reload();
    } catch (err) {
      toastError(errorLabel(errorCode(err)));
    } finally {
      setBusy(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleting || busy) return;
    setBusy(true);
    try {
      await deactivateAdminCategory(deleting.id);
      toastSuccess(t('admin.category-deactivated'));
      setDeleting(null);
      reload();
    } catch (err) {
      toastError(errorLabel(errorCode(err)));
    } finally {
      setBusy(false);
    }
  };

  const rangeStart = total === 0 ? 0 : (page - 1) * PAGE_SIZE + 1;
  const rangeEnd = Math.min(page * PAGE_SIZE, total);
  const PrevChevron = dir === 'rtl' ? ChevronRight : ChevronLeft;
  const NextChevron = dir === 'rtl' ? ChevronLeft : ChevronRight;

  const statusOptions = [
    { value: 'all', label: t('common.all') },
    { value: 'active', label: t('admin.category-status-active') },
    { value: 'inactive', label: t('admin.category-status-inactive') },
  ];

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
            aria-label={t('admin.categories-search')}
            placeholder={t('admin.categories-search')}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="ps-9"
          />
        </div>
        <Select
          aria-label={t('admin.user-status')}
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as 'all' | 'active' | 'inactive')}
          className="w-auto"
          options={statusOptions}
        />
        <Button variant="primary" icon={<Plus size={16} />} onClick={openAdd}>
          {t('admin.add-category')}
        </Button>
      </div>

      {/* Count announcement */}
      <p aria-live="polite" className="text-sm text-neutral-500">
        {t('admin.tab-categories')}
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
          title={t('admin.categories-load-error')}
          description={t('admin.category-save-failed')}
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
              {t('admin.categories-retry')}
            </Button>
          }
        />
      )}

      {!loading && !error && items.length === 0 && (
        <EmptyState icon={<Tag size={28} />} title={t('admin.categories-empty')} />
      )}

      {!loading && !error && items.length > 0 && (
        <div className="space-y-3">
          <div
            className={`space-y-2 transition-opacity ${refreshing ? 'opacity-60' : ''}`}
            aria-busy={refreshing}
          >
            {items.map((cat) => {
              const Icon = getIcon(cat.icon);
              return (
                <div
                  key={cat.id}
                  className="flex items-center gap-3 rounded-lg border border-neutral-200 bg-white p-3"
                >
                  <div
                    className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-${cat.color}-50 text-${cat.color}-600`}
                    aria-hidden="true"
                  >
                    <Icon size={16} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-neutral-800">
                      {lang === 'fr' ? cat.labelFr : cat.labelAr}
                    </p>
                    <p className="truncate text-xs text-neutral-400">{cat.code}</p>
                  </div>
                  <Badge color={cat.active ? 'success' : 'neutral'} size="sm">
                    {cat.active ? t('admin.category-status-active') : t('admin.category-status-inactive')}
                  </Badge>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => openEdit(cat)}
                      aria-label={`${t('common.edit')} — ${cat.labelFr}`}
                      title={t('common.edit')}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-md text-neutral-500 hover:bg-neutral-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary-500 transition-colors"
                    >
                      <Pencil size={15} />
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleActive(cat)}
                      disabled={busy}
                      aria-label={`${cat.active ? t('admin.category-deactivate') : t('admin.category-activate')} — ${cat.labelFr}`}
                      title={cat.active ? t('admin.category-deactivate') : t('admin.category-activate')}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-md text-neutral-500 hover:bg-neutral-100 disabled:opacity-40 disabled:cursor-not-allowed focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary-500 transition-colors"
                    >
                      {cat.active ? <PowerOff size={15} /> : <Power size={15} />}
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleting(cat)}
                      aria-label={`${t('admin.category-delete')} — ${cat.labelFr}`}
                      title={t('admin.category-delete')}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-md text-neutral-500 hover:bg-neutral-100 hover:text-error-600 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary-500 transition-colors"
                    >
                      <Trash2 size={15} />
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

      <p className="text-xs text-neutral-500">{t('admin.categories-hint')}</p>

      {/* Create / edit dialog */}
      <Dialog
        open={dialogOpen}
        onClose={closeDialog}
        title={editing ? t('admin.edit-category') : t('admin.add-category')}
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={closeDialog}>
              {t('common.cancel')}
            </Button>
            <Button variant="primary" onClick={editing ? submitEdit : submitCreate} disabled={busy}>
              {t('common.save')}
            </Button>
          </div>
        }
      >
        <div className="space-y-3">
          {!editing && (
            <Input
              name="category-code"
              label={t('admin.category-code')}
              value={form.code}
              onChange={(e) => setForm({ ...form, code: e.target.value })}
              placeholder={slugify(form.labelFr) || 'carte-chifa'}
              hint={t('admin.category-code-hint')}
            />
          )}
          <Input
            name="category-label-fr"
            label={t('admin.category-label-fr')}
            value={form.labelFr}
            onChange={(e) => {
              const labelFr = e.target.value;
              setForm((prev) => ({
                ...prev,
                labelFr,
                ...(prev.code === '' ? { code: slugify(labelFr) } : {}),
              }));
            }}
            required
          />
          <Input
            name="category-label-ar"
            label={t('admin.category-label-ar')}
            value={form.labelAr}
            onChange={(e) => setForm({ ...form, labelAr: e.target.value })}
            dir="rtl"
            required
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Select
              name="category-color"
              label={t('admin.category-color')}
              value={form.color}
              onChange={(e) => setForm({ ...form, color: e.target.value })}
              options={COLOR_OPTIONS}
            />
            {/* Native select: the design-system Select cannot render <optgroup>,
                which keeps the 80+ icons navigable by family. */}
            <div className="flex flex-col gap-1">
              <label htmlFor="category-icon" className="text-sm font-medium text-neutral-700">
                {t('admin.category-icon')}
              </label>
              <select
                id="category-icon"
                value={form.icon}
                onChange={(e) => setForm({ ...form, icon: e.target.value })}
                className="w-full bg-white border border-neutral-300 rounded-md px-3 py-1.5 text-sm text-neutral-800 focus:border-primary-500 focus:shadow-[0_0_0_2px_#fff,0_0_0_4px_var(--cnas-primary-600)] focus:outline-none cursor-pointer"
              >
                {ICON_GROUPS.map((group) => (
                  <optgroup key={group.label} label={group.label}>
                    {group.options.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </optgroup>
                ))}
              </select>
            </div>
          </div>
          <Input
            name="category-sort-order"
            label={t('admin.category-sort-order')}
            type="number"
            min={0}
            value={form.sortOrder}
            onChange={(e) => setForm({ ...form, sortOrder: parseInt(e.target.value, 10) || 0 })}
          />
          {formError && (
            <p role="alert" className="text-sm text-error-600">
              {formError}
            </p>
          )}
        </div>
      </Dialog>

      {/* Delete confirmation dialog */}
      <Dialog
        open={deleting !== null}
        onClose={() => setDeleting(null)}
        title={t('admin.category-delete-title')}
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setDeleting(null)}>
              {t('common.cancel')}
            </Button>
            <Button variant="primary" onClick={confirmDelete} disabled={busy}>
              {t('admin.category-delete')}
            </Button>
          </div>
        }
      >
        {deleting && (
          <p className="text-sm text-neutral-600">
            {t('admin.category-delete-confirm')} « {lang === 'fr' ? deleting.labelFr : deleting.labelAr} »
          </p>
        )}
      </Dialog>
    </div>
  );
}
