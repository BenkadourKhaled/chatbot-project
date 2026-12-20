import { Keyboard } from 'lucide-react';
import { useI18n } from '@/config/I18nProvider';
import { useConfig } from '@/config/ConfigProvider';

export function Shortcuts() {
  const { t, lang } = useI18n();
  const { config } = useConfig();

  return (
    <div className="w-full px-6 py-6 space-y-4">
      <div className="flex items-center gap-3">
        <Keyboard size={24} className="text-primary-600" />
        <h2 className="text-xl font-semibold text-neutral-800">{t('nav.shortcuts')}</h2>
      </div>

      <div className="bg-white border border-neutral-200 rounded-lg overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-neutral-200 bg-neutral-50 text-xs text-neutral-500 uppercase tracking-wide">
              <th className="text-start font-medium px-4 py-3">
                {lang === 'fr' ? 'Action' : 'الإجراء'}
              </th>
              <th className="text-start font-medium px-4 py-3">
                {lang === 'fr' ? 'Raccourci' : 'الاختصار'}
              </th>
            </tr>
          </thead>
          <tbody>
            {config.shortcuts.map((sc) => (
              <tr key={sc.id} className="border-b border-neutral-100 hover:bg-neutral-50 transition-colors">
                <td className="px-4 py-3 text-neutral-700">
                  {lang === 'fr' ? sc.labelFr : sc.labelAr}
                </td>
                <td className="px-4 py-3">
                  <kbd className="inline-flex items-center gap-1 text-xs font-mono bg-neutral-100 border border-neutral-300 rounded px-2 py-1 text-neutral-600">
                    {sc.keys}
                  </kbd>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
