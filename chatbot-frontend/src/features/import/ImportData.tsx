import { useState, useRef } from 'react';
import { Upload, FileSpreadsheet, AlertCircle, CheckCircle2 } from 'lucide-react';
import { useI18n } from '@/config/I18nProvider';
import { useConfig } from '@/config/ConfigProvider';
import { createQuestion } from '@/lib/api/questions';
import { Button } from '@/design/Button';
import { Badge } from '@/design/Badge';
import { toastSuccess, toastWarning } from '@/design/Toast';

type ImportRow = {
  label: string;
  category: string;
  formulation_fr: string;
  formulation_ar: string;
  formulation_darija: string;
  guichet_response: string;
  errors: string[];
};

export function ImportData() {
  const { t, lang } = useI18n();
  const { config } = useConfig();
  const [rows, setRows] = useState<ImportRow[]>([]);
  const [fileName, setFileName] = useState('');
  const [, setParsing] = useState(false);
  const [importing, setImporting] = useState(false);
  const [imported, setImported] = useState(0);
  const fileRef = useRef<HTMLInputElement>(null);

  const validCategories = new Set(config.categories.map((c) => c.id));

  const parseCSV = (text: string): ImportRow[] => {
    const lines = text.split('\n').filter((l) => l.trim());
    if (lines.length < 2) return [];
    const headers = lines[0].split(',').map((h) => h.trim().toLowerCase());
    const result: ImportRow[] = [];
    const seen = new Set<string>();

    for (let i = 1; i < lines.length; i++) {
      const cells = lines[i].split(',').map((c) => c.trim());
      const get = (names: string[]): string => {
        for (const n of names) {
          const idx = headers.indexOf(n);
          if (idx >= 0) return cells[idx] || '';
        }
        return '';
      };

      const label = get(['label', 'question', 'libelle']);
      const category = get(['category', 'categorie']);
      const formulation_fr = get(['formulation_fr', 'fr']);
      const formulation_ar = get(['formulation_ar', 'ar']);
      const formulation_darija = get(['formulation_darija', 'darija']);
      const guichet_response = get(['guichet_response', 'reponse']);

      const errors: string[] = [];
      if (!label) errors.push(lang === 'fr' ? 'Libellé manquant' : 'الصياغة مفقودة');
      if (category && !validCategories.has(category)) errors.push(lang === 'fr' ? 'Catégorie inconnue' : 'فئة غير معروفة');
      if (label && seen.has(label.toLowerCase())) errors.push(lang === 'fr' ? 'Doublon' : 'مكرر');
      if (label) seen.add(label.toLowerCase());

      result.push({ label, category, formulation_fr, formulation_ar, formulation_darija, guichet_response, errors });
    }
    return result;
  };

  const handleFile = async (file: File) => {
    setFileName(file.name);
    setParsing(true);
    setImported(0);
    const text = await file.text();
    const parsed = parseCSV(text);
    setRows(parsed);
    setParsing(false);
  };

  const validRows = rows.filter((r) => r.errors.length === 0);
  const errorRows = rows.filter((r) => r.errors.length > 0);

  const handleImport = async () => {
    setImporting(true);
    let count = 0;
    for (const row of validRows) {
      try {
        await createQuestion({
          label: row.label,
          category: row.category || null,
          formulation_fr: row.formulation_fr || null,
          formulation_ar: row.formulation_ar || null,
          formulation_darija: row.formulation_darija || null,
          guichet_response: row.guichet_response || null,
          volume: 1,
          status: 'NEW',
          agent_name: 'Import',
          wilaya: 'Import',
          agency: 'Import',
        });
        count++;
      } catch {
        // Skip the failed row and keep importing the rest.
      }
    }
    setImporting(false);
    setImported(count);
    if (count > 0) toastSuccess(`${count} ${lang === 'fr' ? 'questions importées' : 'أسئلة مستوردة'}`);
    if (errorRows.length > 0) toastWarning(`${errorRows.length} ${lang === 'fr' ? 'lignes ignorées (erreurs)' : 'أسطر متجاهلة (أخطاء)'}`);
  };

  const handleReset = () => {
    setRows([]);
    setFileName('');
    setImported(0);
    if (fileRef.current) fileRef.current.value = '';
  };

  return (
    <div className="w-full px-6 py-6 space-y-4">
      <div>
        <h2 className="text-xl font-semibold text-neutral-800">{t('nav.import')}</h2>
        <p className="text-sm text-neutral-500 mt-0.5">
          {lang === 'fr' ? 'Importez des questions depuis un fichier CSV' : 'استورد أسئلة من ملف CSV'}
        </p>
      </div>

      {/* Upload zone */}
      <div
        onClick={() => fileRef.current?.click()}
        className="border-2 border-dashed border-neutral-300 rounded-lg p-8 text-center cursor-pointer hover:border-primary-400 hover:bg-[color-mix(in_srgb,var(--cnas-primary-50)_30%,transparent)] transition-all"
      >
        <input
          ref={fileRef}
          type="file"
          accept=".csv,text/csv"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) handleFile(file);
          }}
        />
        <Upload size={32} className="mx-auto text-neutral-400 mb-2" />
        <p className="text-sm font-medium text-neutral-600">
          {fileName || (lang === 'fr' ? 'Cliquez pour sélectionner un fichier CSV' : 'انقر لتحديد ملف CSV')}
        </p>
        <p className="text-xs text-neutral-400 mt-1">
          {lang === 'fr' ? 'Colonnes: label, category, formulation_fr, formulation_ar, formulation_darija, guichet_response' : 'الأعمدة: label, category, formulation_fr, formulation_ar, formulation_darija, guichet_response'}
        </p>
      </div>

      {/* Preview */}
      {rows.length > 0 && (
        <>
          <div className="flex items-center gap-3 flex-wrap">
            <Badge color="neutral" icon={<FileSpreadsheet size={12} />}>
              {rows.length} {lang === 'fr' ? 'lignes' : 'أسطر'}
            </Badge>
            {validRows.length > 0 && (
              <Badge color="success" icon={<CheckCircle2 size={12} />}>
                {validRows.length} {lang === 'fr' ? 'valides' : 'صالحة'}
              </Badge>
            )}
            {errorRows.length > 0 && (
              <Badge color="error" icon={<AlertCircle size={12} />}>
                {errorRows.length} {lang === 'fr' ? 'erreurs' : 'أخطاء'}
              </Badge>
            )}
            <div className="flex-1" />
            <Button variant="ghost" size="sm" onClick={handleReset}>{t('common.cancel')}</Button>
            <Button
              variant="primary"
              size="sm"
              onClick={handleImport}
              disabled={importing || validRows.length === 0}
            >
              {t('common.import')} ({validRows.length})
            </Button>
          </div>

          {imported > 0 && (
            <div className="flex items-center gap-2 px-4 py-3 bg-success-50 border border-success-200 rounded-lg">
              <CheckCircle2 size={18} className="text-success-600" />
              <p className="text-sm text-success-800">
                {imported} {lang === 'fr' ? 'questions importées avec succès' : 'أسئلة مستوردة بنجاح'}
              </p>
            </div>
          )}

          {/* Table preview */}
          <div className="bg-white border border-neutral-200 rounded-lg overflow-hidden overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-neutral-200 bg-neutral-50 text-xs text-neutral-500 uppercase">
                  <th className="px-3 py-2 text-start font-medium">#</th>
                  <th className="px-3 py-2 text-start font-medium">Label</th>
                  <th className="px-3 py-2 text-start font-medium hidden sm:table-cell">Category</th>
                  <th className="px-3 py-2 text-start font-medium">Errors</th>
                </tr>
              </thead>
              <tbody>
                {rows.slice(0, 50).map((row, i) => (
                  <tr key={i} className={`border-b border-neutral-100 ${row.errors.length > 0 ? 'bg-[color-mix(in_srgb,var(--cnas-error-50)_30%,transparent)]' : ''}`}>
                    <td className="px-3 py-2 tnum text-neutral-400">{i + 1}</td>
                    <td className="px-3 py-2 text-neutral-800 max-w-xs truncate">{row.label || '—'}</td>
                    <td className="px-3 py-2 text-neutral-500 hidden sm:table-cell">{row.category || '—'}</td>
                    <td className="px-3 py-2">
                      {row.errors.length > 0 ? (
                        <span className="text-xs text-error-600">{row.errors.join(', ')}</span>
                      ) : (
                        <CheckCircle2 size={14} className="text-success-600" />
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {rows.length > 50 && (
              <p className="px-3 py-2 text-xs text-neutral-400 text-center">
                {lang === 'fr' ? `+${rows.length - 50} lignes de plus...` : `+${rows.length - 50} أسطر إضافية...`}
              </p>
            )}
          </div>
        </>
      )}
    </div>
  );
}
