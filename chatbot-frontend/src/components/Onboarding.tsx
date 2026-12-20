import { useEffect, useState } from 'react';
import { Zap, BarChart3, Workflow, Settings, X, ChevronRight, ChevronLeft } from 'lucide-react';
import { useI18n } from '@/config/I18nProvider';
import { Button } from '@/design/Button';

const ONBOARD_KEY = 'cnas-onboarded';

export function Onboarding({ currentRoute }: { currentRoute: string }) {
  const { t, dir } = useI18n();
  const [step, setStep] = useState(0);
  const [open, setOpen] = useState(() => localStorage.getItem(ONBOARD_KEY) !== 'true');

  useEffect(() => {
    if (open && currentRoute !== 'quick-entry') {
      localStorage.setItem(ONBOARD_KEY, 'true');
      setOpen(false);
    }
  }, [currentRoute, open]);

  if (!open || currentRoute !== 'quick-entry') return null;

  const steps = [
    { icon: <Zap size={28} />, title: t('onboarding.step1-title'), desc: t('onboarding.step1-desc') },
    { icon: <BarChart3 size={28} />, title: t('onboarding.step2-title'), desc: t('onboarding.step2-desc') },
    { icon: <Workflow size={28} />, title: t('onboarding.step3-title'), desc: t('onboarding.step3-desc') },
    { icon: <Settings size={28} />, title: t('onboarding.step4-title'), desc: t('onboarding.step4-desc') },
  ];

  const skip = () => {
    localStorage.setItem(ONBOARD_KEY, 'true');
    setOpen(false);
  };

  const next = () => {
    if (step < steps.length - 1) setStep((s) => s + 1);
    else skip();
  };

  const prev = () => step > 0 && setStep((s) => s - 1);
  const isRtl = dir === 'rtl';
  const nextIcon = isRtl ? <ChevronLeft size={16} /> : <ChevronRight size={16} />;
  const prevIcon = isRtl ? <ChevronRight size={16} /> : <ChevronLeft size={16} />;

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center p-4 bg-[color-mix(in_srgb,var(--cnas-neutral-900)_40%,transparent)]">
      <div className="bg-white rounded-lg shadow-lg w-full max-w-md p-6 cnas-animate-slide-up">
        <div className="flex items-center justify-between mb-6">
          <p className="text-sm font-medium text-primary-600">{t('onboarding.welcome')}</p>
          <button onClick={skip} className="p-1 text-neutral-400 hover:text-neutral-600 rounded">
            <X size={18} />
          </button>
        </div>

        <div className="flex flex-col items-center text-center mb-6">
          <div className="w-16 h-16 rounded-full bg-primary-50 flex items-center justify-center text-primary-600 mb-4">
            {steps[step].icon}
          </div>
          <h2 className="text-lg font-semibold text-neutral-800 mb-1">{steps[step].title}</h2>
          <p className="text-sm text-neutral-500">{steps[step].desc}</p>
        </div>

        {/* Progress dots */}
        <div className="flex items-center justify-center gap-1.5 mb-6">
          {steps.map((_, i) => (
            <div
              key={i}
              className={`h-1.5 rounded-full transition-all duration-normal ${
                i === step ? 'w-6 bg-primary-600' : 'w-1.5 bg-neutral-300'
              }`}
            />
          ))}
        </div>

        <div className="flex items-center justify-between">
          <button onClick={skip} className="text-sm text-neutral-400 hover:text-neutral-600">
            {t('onboarding.skip')}
          </button>
          <div className="flex items-center gap-2">
            {step > 0 && (
              <Button variant="ghost" size="sm" icon={prevIcon} onClick={prev}>
                {t('common.previous')}
              </Button>
            )}
            <Button variant="primary" size="sm" iconRight={nextIcon} onClick={next}>
              {step === steps.length - 1 ? t('onboarding.start') : t('common.next')}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
