import { useState, useRef } from 'react';
import {
  Plus, Trash2, GripVertical, ArrowUp, ArrowDown, Download, Upload,
  RotateCcw, Eye, EyeOff, AlertTriangle, Shield, Palette,
} from 'lucide-react';
import { useI18n } from '@/config/I18nProvider';
import { useConfig } from '@/config/ConfigProvider';
import { type Field, type Status, type DlpRule, type Shortcut } from '@/config/schema';
import { Button } from '@/design/Button';
import { Input, Textarea } from '@/design/Input';
import { Badge } from '@/design/Badge';
import { Dialog } from '@/design/Dialog';
import { toastSuccess, toastError } from '@/design/Toast';
import { checkDlp } from '@/lib/dlp';
import { UsersTab } from './UsersTab';
import { CategoriesTab } from './CategoriesTab';
import { DocumentsTab } from './DocumentsTab';

type AdminTab = 'forms' | 'users' | 'categories' | 'documents' | 'chatbot' | 'workflow' | 'dlp' | 'thresholds' | 'dashboard' | 'shortcuts' | 'config';

export function AdminSettings() {
  const { t, lang } = useI18n();
  const [tab, setTab] = useState<AdminTab>('forms');

  const tabs: { id: AdminTab; label: string }[] = [
    { id: 'forms', label: t('admin.tab-forms') },
    { id: 'users', label: t('admin.tab-users') },
    { id: 'categories', label: t('admin.tab-categories') },
    { id: 'documents', label: t('admin.tab-documents') },
    { id: 'chatbot', label: (lang === 'ar' ? 'المساعد' : 'Chatbot') },
    { id: 'workflow', label: t('admin.tab-workflow') },
    { id: 'dlp', label: t('admin.tab-dlp') },
    { id: 'thresholds', label: t('admin.tab-thresholds') },
    { id: 'dashboard', label: t('admin.tab-dashboard') },
    { id: 'shortcuts', label: t('admin.tab-shortcuts') },
    { id: 'config', label: t('admin.tab-config') },
  ];

  return (
    <div className="w-full px-6 py-6 space-y-4">
      <div>
        <h2 className="text-xl font-semibold text-neutral-800">{t('admin.title')}</h2>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-1 border-b border-neutral-200">
        {tabs.map((tabItem) => (
          <button
            key={tabItem.id}
            onClick={() => setTab(tabItem.id)}
            className={[
              'px-3 py-2 text-sm font-medium border-b-2 transition-colors -mb-px',
              tab === tabItem.id
                ? 'border-primary-600 text-primary-700'
                : 'border-transparent text-neutral-500 hover:text-neutral-700 hover:border-neutral-300',
            ].join(' ')}
          >
            {tabItem.label}
          </button>
        ))}
      </div>

      {tab === 'forms' && <FormsTab />}
      {tab === 'users' && <UsersTab />}
      {tab === 'categories' && <CategoriesTab />}
      {tab === 'documents' && <DocumentsTab />}
      {tab === 'chatbot' && <ChatbotSettingsTab />}
      {tab === 'workflow' && <WorkflowTab />}
      {tab === 'dlp' && <DlpTab />}
      {tab === 'thresholds' && <ThresholdsTab />}
      {tab === 'dashboard' && <DashboardTab />}
      {tab === 'shortcuts' && <ShortcutsTab />}
      {tab === 'config' && <ConfigTab />}
    </div>
  );
}

function FormsTab() {
  const { t, lang } = useI18n();
  const { config, setConfig } = useConfig();
  const [formType, setFormType] = useState<'quickEntryFields' | 'conversionFields'>('quickEntryFields');

  const fields = [...config[formType]].sort((a, b) => a.order - b.order);

  const moveField = (index: number, dir: -1 | 1) => {
    const newIndex = index + dir;
    if (newIndex < 0 || newIndex >= fields.length) return;
    const reordered = [...fields];
    [reordered[index], reordered[newIndex]] = [reordered[newIndex], reordered[index]];
    reordered.forEach((f, i) => (f.order = i));
    setConfig({ ...config, [formType]: reordered });
  };

  const toggleVisible = (id: string) => {
    setConfig({
      ...config,
      [formType]: config[formType].map((f) => (f.id === id ? { ...f, visible: !f.visible } : f)),
    });
  };

  const toggleRequired = (id: string) => {
    setConfig({
      ...config,
      [formType]: config[formType].map((f) => (f.id === id ? { ...f, required: !f.required } : f)),
    });
  };

  const removeField = (id: string) => {
    setConfig({ ...config, [formType]: config[formType].filter((f) => f.id !== id) });
    toastSuccess(t('toast.deleted'));
  };

  const addField = () => {
    const newField: Field = {
      id: `field-${Date.now()}`,
      type: 'text',
      labelFr: 'Nouveau champ',
      labelAr: 'حقل جديد',
      required: false,
      visible: true,
      order: fields.length,
    };
    setConfig({ ...config, [formType]: [...config[formType], newField] });
    toastSuccess(t('toast.saved'));
  };

  return (
    <div className="space-y-4">
      <div className="flex gap-2">
        <Button variant={formType === 'quickEntryFields' ? 'primary' : 'outline'} size="sm" onClick={() => setFormType('quickEntryFields')}>
          {lang === 'fr' ? 'Saisie rapide' : 'الإدخال السريع'}
        </Button>
        <Button variant={formType === 'conversionFields' ? 'primary' : 'outline'} size="sm" onClick={() => setFormType('conversionFields')}>
          {lang === 'fr' ? 'Conversion Q/R' : 'تحويل س/ج'}
        </Button>
        <div className="flex-1" />
        <Button variant="primary" size="sm" icon={<Plus size={14} />} onClick={addField}>
          {t('admin.add-field')}
        </Button>
      </div>

      <div className="space-y-2">
        {fields.map((field, index) => (
          <div key={field.id} className="flex items-center gap-2 bg-white border border-neutral-200 rounded-lg p-3">
            <GripVertical size={16} className="text-neutral-300 flex-shrink-0" />
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-neutral-700 truncate">
                {lang === 'fr' ? field.labelFr : field.labelAr}
              </p>
              <p className="text-xs text-neutral-400">
                {field.type} · {field.id}
              </p>
            </div>
            <button
              onClick={() => toggleRequired(field.id)}
              className={`text-xs px-2 py-1 rounded font-medium transition-colors ${
                field.required ? 'bg-error-50 text-error-700' : 'bg-neutral-100 text-neutral-400'
              }`}
            >
              {lang === 'fr' ? 'Obligatoire' : 'إلزامي'}
            </button>
            <button onClick={() => toggleVisible(field.id)} className="p-1.5 text-neutral-400 hover:text-neutral-600 rounded">
              {field.visible ? <Eye size={16} /> : <EyeOff size={16} />}
            </button>
            <button onClick={() => moveField(index, -1)} disabled={index === 0} className="p-1 text-neutral-400 hover:text-neutral-600 disabled:opacity-30">
              <ArrowUp size={16} />
            </button>
            <button onClick={() => moveField(index, 1)} disabled={index === fields.length - 1} className="p-1 text-neutral-400 hover:text-neutral-600 disabled:opacity-30">
              <ArrowDown size={16} />
            </button>
            <button onClick={() => removeField(field.id)} className="p-1.5 text-neutral-400 hover:text-error-600 rounded">
              <Trash2 size={16} />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}

function WorkflowTab() {
  const { t, lang } = useI18n();
  const { config, setConfig } = useConfig();

  const removeStatus = (id: string) => {
    setConfig({ ...config, statuses: config.statuses.filter((s) => s.id !== id) });
    toastSuccess(t('toast.deleted'));
  };

  const addStatus = () => {
    const newStatus: Status = {
      id: `STATUS_${Date.now()}`,
      labelFr: 'Nouveau statut',
      labelAr: 'حالة جديدة',
      color: 'neutral',
      order: config.statuses.length,
      transitions: [],
    };
    setConfig({ ...config, statuses: [...config.statuses, newStatus] });
    toastSuccess(t('toast.saved'));
  };

  return (
    <div className="space-y-3">
      <div className="flex justify-end">
        <Button variant="primary" size="sm" icon={<Plus size={14} />} onClick={addStatus}>
          {t('admin.add-status')}
        </Button>
      </div>
      <div className="space-y-2">
        {[...config.statuses].sort((a, b) => a.order - b.order).map((status) => (
          <div key={status.id} className="flex items-center gap-3 bg-white border border-neutral-200 rounded-lg p-3">
            <Badge color={status.color}>{lang === 'fr' ? status.labelFr : status.labelAr}</Badge>
            <span className="text-xs text-neutral-400 font-mono">{status.id}</span>
            <div className="flex-1" />
            <span className="text-xs text-neutral-400">
              {status.transitions.length} {lang === 'fr' ? 'transitions' : 'انتقالات'}
            </span>
            <button onClick={() => removeStatus(status.id)} className="p-1.5 text-neutral-400 hover:text-error-600 rounded">
              <Trash2 size={16} />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}

function DlpTab() {
  const { t, lang } = useI18n();
  const { config, setConfig } = useConfig();
  const [testText, setTestText] = useState('');
  const [testResult, setTestResult] = useState<{ warnings: string[]; blocked: string[] } | null>(null);

  const toggleActive = (id: string) => {
    setConfig({
      ...config,
      dlpRules: config.dlpRules.map((r) => (r.id === id ? { ...r, active: !r.active } : r)),
    });
  };

  const removeRule = (id: string) => {
    setConfig({ ...config, dlpRules: config.dlpRules.filter((r) => r.id !== id) });
    toastSuccess(t('toast.deleted'));
  };

  const addRule = () => {
    const newRule: DlpRule = {
      id: `dlp-${Date.now()}`,
      labelFr: 'Nouvelle règle',
      labelAr: 'قاعدة جديدة',
      pattern: '\\d+',
      action: 'warn',
      active: true,
    };
    setConfig({ ...config, dlpRules: [...config.dlpRules, newRule] });
    toastSuccess(t('toast.saved'));
  };

  const handleTest = () => {
    const result = checkDlp(testText, config.dlpRules);
    setTestResult({ warnings: result.warnings, blocked: result.blocked });
  };

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Button variant="primary" size="sm" icon={<Plus size={14} />} onClick={addRule}>
          {t('admin.add-rule')}
        </Button>
      </div>

      <div className="space-y-2">
        {config.dlpRules.map((rule) => (
          <div key={rule.id} className="flex items-center gap-3 bg-white border border-neutral-200 rounded-lg p-3">
            <Shield size={16} className={rule.action === 'block' ? 'text-error-600' : 'text-accent-600'} />
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-neutral-700">{lang === 'fr' ? rule.labelFr : rule.labelAr}</p>
              <p className="text-xs text-neutral-400 font-mono truncate">{rule.pattern}</p>
            </div>
            <Badge color={rule.action === 'block' ? 'error' : 'warning'}>
              {rule.action === 'block' ? (lang === 'fr' ? 'Bloquer' : 'حظر') : (lang === 'fr' ? 'Avertir' : 'تنبيه')}
            </Badge>
            <button
              onClick={() => toggleActive(rule.id)}
              className={`text-xs px-2 py-1 rounded font-medium transition-colors ${
                rule.active ? 'bg-success-50 text-success-700' : 'bg-neutral-100 text-neutral-400'
              }`}
            >
              {rule.active ? (lang === 'fr' ? 'Actif' : 'نشط') : (lang === 'fr' ? 'Inactif' : 'غير نشط')}
            </button>
            <button onClick={() => removeRule(rule.id)} className="p-1.5 text-neutral-400 hover:text-error-600 rounded">
              <Trash2 size={16} />
            </button>
          </div>
        ))}
      </div>

      {/* DLP Test zone */}
      <div className="border border-neutral-200 rounded-lg p-4 bg-white">
        <h3 className="text-sm font-semibold text-neutral-700 mb-2">{t('admin.test-dlp')}</h3>
        <Textarea
          value={testText}
          onChange={(e) => setTestText(e.target.value)}
          placeholder={t('admin.test-dlp-placeholder')}
          rows={3}
        />
        <Button variant="outline" size="sm" className="mt-2" onClick={handleTest}>
          {t('admin.test-dlp')}
        </Button>
        {testResult && (
          <div className="mt-3 space-y-1.5">
            {testResult.blocked.length > 0 && (
              <div className="flex items-center gap-2 text-sm text-error-700">
                <AlertTriangle size={14} />
                {lang === 'fr' ? 'Bloqué:' : 'محظور:'} {testResult.blocked.join(', ')}
              </div>
            )}
            {testResult.warnings.length > 0 && (
              <div className="flex items-center gap-2 text-sm text-accent-700">
                <AlertTriangle size={14} />
                {lang === 'fr' ? 'Avertissement:' : 'تنبيه:'} {testResult.warnings.join(', ')}
              </div>
            )}
            {testResult.blocked.length === 0 && testResult.warnings.length === 0 && (
              <p className="text-sm text-success-700">
                {lang === 'fr' ? 'Aucune détection — texte conforme' : 'لا اكتشاف - النص مطابق'}
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function ThresholdsTab() {
  const { t, lang } = useI18n();
  const { config, setConfig } = useConfig();

  const update = (key: keyof typeof config.thresholds, value: number) => {
    setConfig({ ...config, thresholds: { ...config.thresholds, [key]: value } });
  };

  const thresholds: { key: keyof typeof config.thresholds; labelFr: string; labelAr: string; unit: string }[] = [
    { key: 'similarityThreshold', labelFr: 'Seuil de similarité', labelAr: 'عتبة التشابه', unit: '0-1' },
    { key: 'plusOneLimit', labelFr: 'Limite de +1', labelAr: 'حد +1', unit: '' },
    { key: 'undoCountdownSeconds', labelFr: 'Durée du compte à rebours d\'annulation', labelAr: 'مدة العد التنازلي للإلغاء', unit: 's' },
    { key: 'retentionDays', labelFr: 'Durée de conservation', labelAr: 'مدة الحفظ', unit: lang === 'fr' ? 'jours' : 'أيام' },
  ];

  return (
    <div className="space-y-4">
      <div className="bg-white border border-neutral-200 rounded-lg p-4 space-y-4">
        {thresholds.map((th) => (
          <div key={th.key} className="flex items-center gap-3">
            <label className="text-sm text-neutral-700 flex-1">
              {lang === 'fr' ? th.labelFr : th.labelAr}
              <span className="text-xs text-neutral-400 ms-2">({th.unit})</span>
            </label>
            <input
              type="number"
              step={th.key === 'similarityThreshold' ? '0.05' : '1'}
              min="0"
              max={th.key === 'similarityThreshold' ? '1' : undefined}
              value={config.thresholds[th.key]}
              onChange={(e) => update(th.key, parseFloat(e.target.value) || 0)}
              className="w-24 border border-neutral-300 rounded-md px-3 py-1.5 text-sm text-end tnum focus:border-primary-500 focus:outline-none"
            />
          </div>
        ))}
      </div>
      <Button variant="ghost" size="sm" icon={<RotateCcw size={14} />} onClick={() => {
        setConfig({
          ...config,
          thresholds: { similarityThreshold: 0.85, plusOneLimit: 50, undoCountdownSeconds: 10, retentionDays: 365 },
        });
        toastSuccess(t('toast.saved'));
      }}>
        {t('admin.reset')}
      </Button>
    </div>
  );
}

function DashboardTab() {
  const { lang } = useI18n();
  const { config, setConfig } = useConfig();

  const toggleWidget = (id: string) => {
    setConfig({
      ...config,
      widgets: config.widgets.map((w) => (w.id === id ? { ...w, enabled: !w.enabled } : w)),
    });
  };

  const moveWidget = (index: number, dir: -1 | 1) => {
    const widgets = [...config.widgets].sort((a, b) => a.order - b.order);
    const newIndex = index + dir;
    if (newIndex < 0 || newIndex >= widgets.length) return;
    [widgets[index], widgets[newIndex]] = [widgets[newIndex], widgets[index]];
    widgets.forEach((w, i) => (w.order = i));
    setConfig({ ...config, widgets });
  };

  const sortedWidgets = [...config.widgets].sort((a, b) => a.order - b.order);

  return (
    <div className="space-y-2">
      {sortedWidgets.map((widget, index) => (
        <div key={widget.id} className="flex items-center gap-3 bg-white border border-neutral-200 rounded-lg p-3">
          <Palette size={16} className="text-neutral-300" />
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium text-neutral-700">{lang === 'fr' ? widget.labelFr : widget.labelAr}</p>
            <p className="text-xs text-neutral-400 font-mono">{widget.type}</p>
          </div>
          <button
            onClick={() => toggleWidget(widget.id)}
            className={`text-xs px-2 py-1 rounded font-medium transition-colors ${
              widget.enabled ? 'bg-success-50 text-success-700' : 'bg-neutral-100 text-neutral-400'
            }`}
          >
            {widget.enabled ? (lang === 'fr' ? 'Affiché' : 'معروض') : (lang === 'fr' ? 'Masqué' : 'مخفي')}
          </button>
          <button onClick={() => moveWidget(index, -1)} disabled={index === 0} className="p-1 text-neutral-400 hover:text-neutral-600 disabled:opacity-30">
            <ArrowUp size={16} />
          </button>
          <button onClick={() => moveWidget(index, 1)} disabled={index === sortedWidgets.length - 1} className="p-1 text-neutral-400 hover:text-neutral-600 disabled:opacity-30">
            <ArrowDown size={16} />
          </button>
        </div>
      ))}
    </div>
  );
}

function ShortcutsTab() {
  const { t, lang } = useI18n();
  const { config, setConfig } = useConfig();

  const updateShortcut = (id: string, key: string, value: string) => {
    setConfig({
      ...config,
      shortcuts: config.shortcuts.map((s) => (s.id === id ? { ...s, [key]: value } : s)),
    });
  };

  const removeShortcut = (id: string) => {
    setConfig({ ...config, shortcuts: config.shortcuts.filter((s) => s.id !== id) });
    toastSuccess(t('toast.deleted'));
  };

  const addShortcut = () => {
    const newSc: Shortcut = {
      id: `sc-${Date.now()}`,
      labelFr: 'Nouveau raccourci',
      labelAr: 'اختصار جديد',
      keys: 'Ctrl+?',
      action: 'new-action',
    };
    setConfig({ ...config, shortcuts: [...config.shortcuts, newSc] });
    toastSuccess(t('toast.saved'));
  };

  return (
    <div className="space-y-3">
      <div className="flex justify-end">
        <Button variant="primary" size="sm" icon={<Plus size={14} />} onClick={addShortcut}>
          {lang === 'fr' ? 'Ajouter' : 'إضافة'}
        </Button>
      </div>
      <div className="space-y-2">
        {config.shortcuts.map((sc) => (
          <div key={sc.id} className="flex items-center gap-2 bg-white border border-neutral-200 rounded-lg p-3">
            <Input
              value={lang === 'fr' ? sc.labelFr : sc.labelAr}
              onChange={(e) => updateShortcut(sc.id, lang === 'fr' ? 'labelFr' : 'labelAr', e.target.value)}
              className="flex-1"
            />
            <input
              type="text"
              value={sc.keys}
              onChange={(e) => updateShortcut(sc.id, 'keys', e.target.value)}
              className="w-28 border border-neutral-300 rounded-md px-3 py-1.5 text-sm font-mono text-center focus:border-primary-500 focus:outline-none"
            />
            <button onClick={() => removeShortcut(sc.id)} className="p-1.5 text-neutral-400 hover:text-error-600 rounded">
              <Trash2 size={16} />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}

function ConfigTab() {
  const { t, lang } = useI18n();
  const { exportConfig, importConfig, resetConfig } = useConfig();
  const [importText, setImportText] = useState('');
  const [resetDialog, setResetDialog] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const handleExport = () => {
    const json = exportConfig();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `app-config-${new Date().toISOString().split('T')[0]}.json`;
    a.click();
    URL.revokeObjectURL(url);
    toastSuccess(t('toast.saved'));
  };

  const handleImport = async () => {
    const result = await importConfig(importText);
    if (result.ok) {
      toastSuccess(t('toast.saved'));
      setImportText('');
    } else {
      toastError(result.error || t('toast.error'));
    }
  };

  const handleFileImport = async (file: File) => {
    const text = await file.text();
    setImportText(text);
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Export */}
        <div className="bg-white border border-neutral-200 rounded-lg p-4">
          <h3 className="text-sm font-semibold text-neutral-700 mb-2 flex items-center gap-2">
            <Download size={16} className="text-primary-600" />
            {t('admin.export')}
          </h3>
          <p className="text-xs text-neutral-500 mb-3">
            {lang === 'fr' ? 'Télécharge la configuration complète au format JSON.' : 'يحمّل التكوين الكامل بصيغة JSON.'}
          </p>
          <Button variant="outline" size="sm" icon={<Download size={14} />} onClick={handleExport} fullWidth>
            {t('admin.export')}
          </Button>
        </div>

        {/* Import */}
        <div className="bg-white border border-neutral-200 rounded-lg p-4">
          <h3 className="text-sm font-semibold text-neutral-700 mb-2 flex items-center gap-2">
            <Upload size={16} className="text-secondary-600" />
            {t('admin.import')}
          </h3>
          <p className="text-xs text-neutral-500 mb-3">
            {lang === 'fr' ? 'Collez un JSON ou importez un fichier.' : 'الصق JSON أو استورد ملفا.'}
          </p>
          <input
            ref={fileRef}
            type="file"
            accept=".json,application/json"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) handleFileImport(file);
            }}
          />
          <Button variant="ghost" size="sm" icon={<Upload size={14} />} onClick={() => fileRef.current?.click()} fullWidth>
            {lang === 'fr' ? 'Choisir un fichier' : 'اختر ملفا'}
          </Button>
        </div>
      </div>

      {importText && (
        <div className="bg-white border border-neutral-200 rounded-lg p-4">
          <Textarea
            value={importText}
            onChange={(e) => setImportText(e.target.value)}
            rows={10}
            className="font-mono text-xs"
          />
          <div className="flex justify-end gap-2 mt-2">
            <Button variant="ghost" size="sm" onClick={() => setImportText('')}>{t('common.cancel')}</Button>
            <Button variant="primary" size="sm" onClick={handleImport}>{t('common.import')}</Button>
          </div>
        </div>
      )}

      {/* Reset */}
      <div className="bg-white border border-error-200 rounded-lg p-4">
        <h3 className="text-sm font-semibold text-error-700 mb-2 flex items-center gap-2">
          <RotateCcw size={16} />
          {t('admin.reset')}
        </h3>
        <p className="text-xs text-neutral-500 mb-3">
          {lang === 'fr' ? 'Rétablit tous les paramètres par défaut. Cette action est irréversible.' : 'يستعيد جميع المعايير الافتراضية. هذا الإجراء لا رجعة فيه.'}
        </p>
        <Button variant="danger" size="sm" onClick={() => setResetDialog(true)}>
          {t('admin.reset')}
        </Button>
      </div>

      <Dialog
        open={resetDialog}
        onClose={() => setResetDialog(false)}
        title={lang === 'fr' ? 'Confirmer la réinitialisation' : 'تأكيد إعادة التعيين'}
        footer={
          <>
            <Button variant="ghost" onClick={() => setResetDialog(false)}>{t('common.cancel')}</Button>
            <Button variant="danger" onClick={() => {
              resetConfig();
              setResetDialog(false);
              toastSuccess(t('toast.saved'));
            }}>
              {t('common.confirm')}
            </Button>
          </>
        }
      >
        <p className="text-sm text-neutral-600">
          {lang === 'fr' ? 'Tous les paramètres reviendront aux valeurs par défaut. Cette action est irréversible.' : 'ستعود جميع الإعدادات إلى القيم الافتراضية. هذا الإجراء لا رجعة فيه.'}
        </p>
      </Dialog>
    </div>
  );
}
function ChatbotSettingsTab() {
  const { lang } = useI18n();
  const { config, setConfig } = useConfig();
  const c = config.chatbot;

  const update = (patch: Partial<typeof c>) => setConfig({ ...config, chatbot: { ...c, ...patch } });
  const updateSuggestion = (id: string, patch: Partial<typeof c.suggestions[number]>) => {
    update({ suggestions: c.suggestions.map((s) => (s.id === id ? { ...s, ...patch } : s)) });
  };
  const addSuggestion = () => {
    const id = 'cs-' + Date.now().toString(36);
    update({ suggestions: [...c.suggestions, { id, fr: '', ar: '', active: true }] });
  };
  const removeSuggestion = (id: string) => update({ suggestions: c.suggestions.filter((s) => s.id !== id) });

  return (
    <div className="space-y-6">
      <div className="bg-white border border-neutral-200 rounded-lg p-4 space-y-4">
        <h3 className="text-sm font-semibold text-neutral-800">{lang === 'ar' ? 'هوية المساعد' : 'Identité du chatbot'}</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <Input label={lang === 'ar' ? 'الاسم (FR)' : 'Nom (FR)'} value={c.nameFr} onChange={(e) => update({ nameFr: e.target.value })} />
          <Input label={lang === 'ar' ? 'الاسم (AR)' : 'Nom (AR)'} value={c.nameAr} onChange={(e) => update({ nameAr: e.target.value })} dir="rtl" />
        </div>
      </div>

      <div className="bg-white border border-neutral-200 rounded-lg p-4 space-y-4">
        <h3 className="text-sm font-semibold text-neutral-800">{lang === 'ar' ? 'رسالة الترحيب' : "Message d'accueil"}</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <Input label="Eyebrow (FR)" value={c.welcomeEyebrowFr} onChange={(e) => update({ welcomeEyebrowFr: e.target.value })} />
          <Input label="Eyebrow (AR)" value={c.welcomeEyebrowAr} onChange={(e) => update({ welcomeEyebrowAr: e.target.value })} dir="rtl" />
          <Input label={lang === 'ar' ? 'العنوان (FR)' : 'Titre (FR)'} value={c.welcomeTitleFr} onChange={(e) => update({ welcomeTitleFr: e.target.value })} />
          <Input label={lang === 'ar' ? 'العنوان (AR)' : 'Titre (AR)'} value={c.welcomeTitleAr} onChange={(e) => update({ welcomeTitleAr: e.target.value })} dir="rtl" />
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div>
            <label className="block text-sm font-medium text-neutral-700 mb-1">Description (FR)</label>
            <Textarea value={c.welcomeDescFr} onChange={(e) => update({ welcomeDescFr: e.target.value })} rows={3} />
          </div>
          <div>
            <label className="block text-sm font-medium text-neutral-700 mb-1">Description (AR)</label>
            <Textarea value={c.welcomeDescAr} onChange={(e) => update({ welcomeDescAr: e.target.value })} rows={3} dir="rtl" />
          </div>
        </div>
      </div>

      <div className="bg-white border border-neutral-200 rounded-lg p-4 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-neutral-800">{lang === 'ar' ? 'اقتراحات الأسئلة' : 'Suggestions de questions'}</h3>
            <p className="text-xs text-neutral-500 mt-0.5">{lang === 'ar' ? 'تظهر في شاشة الترحيب. إذا كانت فارغة، سيستخدم النظام أحدث الأسئلة الرسمية.' : "Affichées sur l'accueil du chatbot. Si vide, le système utilise les dernières Q/R publiées."}</p>
          </div>
          <Button variant="outline" size="sm" icon={<Plus size={14} />} onClick={addSuggestion}>{lang === 'ar' ? 'إضافة' : 'Ajouter'}</Button>
        </div>
        <div className="space-y-3">
          {c.suggestions.map((s, idx) => (
            <div key={s.id} className="border border-neutral-200 rounded-lg p-3 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-neutral-500">#{idx + 1}</span>
                <div className="flex items-center gap-2">
                  <label className="inline-flex items-center gap-1.5 text-xs text-neutral-600">
                    <input type="checkbox" checked={s.active} onChange={(e) => updateSuggestion(s.id, { active: e.target.checked })} />
                    {lang === 'ar' ? 'مفعل' : 'Actif'}
                  </label>
                  <button type="button" onClick={() => removeSuggestion(s.id)} className="p-1 text-neutral-400 hover:text-error-600"><Trash2 size={14} /></button>
                </div>
              </div>
              <Input label="FR" value={s.fr} onChange={(e) => updateSuggestion(s.id, { fr: e.target.value })} />
              <Input label="AR" value={s.ar} onChange={(e) => updateSuggestion(s.id, { ar: e.target.value })} dir="rtl" />
            </div>
          ))}
          {c.suggestions.length === 0 && <p className="text-sm text-neutral-400">{lang === 'ar' ? 'لا توجد اقتراحات مخصصة.' : 'Aucune suggestion personnalisée.'}</p>}
        </div>
      </div>

      <div className="bg-white border border-neutral-200 rounded-lg p-4 space-y-3">
        <h3 className="text-sm font-semibold text-neutral-800">{lang === 'ar' ? 'السلوك والعرض' : 'Comportement et affichage'}</h3>
        <label className="flex items-center gap-2 text-sm text-neutral-700">
          <input type="checkbox" checked={c.showSuggestions} onChange={(e) => update({ showSuggestions: e.target.checked })} />
          {lang === 'ar' ? 'إظهار الاقتراحات' : 'Afficher les suggestions'}
        </label>
        <label className="flex items-center gap-2 text-sm text-neutral-700">
          <input type="checkbox" checked={c.showTrustBadges} onChange={(e) => update({ showTrustBadges: e.target.checked })} />
          {lang === 'ar' ? 'إظهار شارات الثقة' : 'Afficher les badges de confiance'}
        </label>
        <label className="flex items-center gap-2 text-sm text-neutral-700">
          <input type="checkbox" checked={c.showDisclaimer} onChange={(e) => update({ showDisclaimer: e.target.checked })} />
          {lang === 'ar' ? 'إظهار التنبيه' : 'Afficher l’avertissement'}
        </label>
        <label className="flex items-center gap-2 text-sm text-neutral-700">
          <input type="checkbox" checked={c.showSources} onChange={(e) => update({ showSources: e.target.checked })} />
          {lang === 'ar' ? 'إظهار كتلة المصادر' : 'Afficher le bloc sources'}
        </label>
        <div className="max-w-xs">
          <Input label={lang === 'ar' ? 'عدد الاقتراحات' : 'Nombre de suggestions'} type="number" min={1} max={8} value={String(c.maxSuggestions)} onChange={(e) => update({ maxSuggestions: Math.max(1, Math.min(8, Number(e.target.value) || 4)) })} />
        </div>
      </div>
    </div>
  );
}
