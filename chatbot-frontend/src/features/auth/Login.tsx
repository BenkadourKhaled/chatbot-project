import { useState, useMemo, type FormEvent } from 'react';
import {
  ShieldCheck,
  Lock,
  Mail,
  Eye,
  EyeOff,
  ArrowRight,
  ArrowLeft,
  Loader2,
  Check,
  BarChart3,
  ClipboardList,
  Settings,
  Languages,
} from 'lucide-react';
import { useI18n } from '@/config/I18nProvider';
import { useAuth } from '@/config/AuthProvider';
import { TEST_USERS, type Role, type TestUser } from '@/lib/auth';

function RoleIcon({ role, size = 18 }: { role: Role; size?: number }) {
  if (role === 'agent') return <ClipboardList size={size} />;
  if (role === 'supervisor') return <BarChart3 size={size} />;
  return <Settings size={size} />;
}

const ROLE_ACCENT: Record<Role, { ring: string; chip: string }> = {
  agent: {
    ring: 'hover:border-secondary-400 hover:shadow-[0_12px_30px_-12px_var(--cnas-secondary-500)]',
    chip: 'bg-secondary-50 text-secondary-700 border-secondary-200',
  },
  supervisor: {
    ring: 'hover:border-accent-400 hover:shadow-[0_12px_30px_-12px_var(--cnas-accent-500)]',
    chip: 'bg-accent-50 text-accent-700 border-accent-200',
  },
  admin: {
    ring: 'hover:border-primary-400 hover:shadow-[0_12px_30px_-12px_var(--cnas-primary-600)]',
    chip: 'bg-primary-50 text-primary-700 border-primary-200',
  },
};

export function Login() {
  const { t, lang, setLang, dir } = useI18n();
  const { login, status, error, clearError, users } = useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [remember, setRemember] = useState(true);
  const [touched, setTouched] = useState(false);
  const [pendingUser, setPendingUser] = useState<string | null>(null);

  const submitting = status === 'authenticating';
  const isRtl = dir === 'rtl';
  const Arrow = isRtl ? ArrowLeft : ArrowRight;

  // Demo shortcuts: the seed accounts that are still active in the store.
  const demoIds = useMemo(() => new Set(TEST_USERS.map((u) => u.id)), []);
  const demoUsers = useMemo(
    () => users.filter((u) => demoIds.has(u.id) && u.active),
    [users, demoIds]
  );

  const emailInvalid = touched && !email.trim();
  const passwordInvalid = touched && !password;

  const roleShort = (r: Role) =>
    r === 'agent'
      ? lang === 'fr' ? 'Agent' : 'موظف'
      : r === 'supervisor'
      ? lang === 'fr' ? 'Superviseur' : 'مشرف'
      : lang === 'fr' ? 'Admin' : 'مدير';

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setTouched(true);
    if (!email.trim() || !password) return;
    await login(email, password);
  };

  const handleQuick = async (u: TestUser) => {
    setTouched(false);
    clearError();
    setPendingUser(u.id);
    setEmail(u.email);
    setPassword(u.password);
    const ok = await login(u.email, u.password);
    if (!ok) setPendingUser(null);
  };

  return (
    <div className="relative h-[100dvh] w-full overflow-hidden flex items-center justify-center bg-neutral-50 px-4">
      {/* Decorative background */}
      <div
        className="pointer-events-none absolute inset-0 opacity-[0.7]"
        style={{
          backgroundImage:
            'linear-gradient(var(--cnas-neutral-200) 1px, transparent 1px), linear-gradient(90deg, var(--cnas-neutral-200) 1px, transparent 1px)',
          backgroundSize: '46px 46px',
          maskImage: 'radial-gradient(ellipse at 50% 0%, black 25%, transparent 72%)',
          WebkitMaskImage: 'radial-gradient(ellipse at 50% 0%, black 25%, transparent 72%)',
        }}
      />
      <div className="pointer-events-none absolute -top-32 -start-24 w-[26rem] h-[26rem] rounded-full bg-[color-mix(in_srgb,var(--cnas-primary-500)_15%,transparent)] blur-3xl cnas-animate-float" />
      <div className="pointer-events-none absolute -bottom-32 -end-24 w-[24rem] h-[24rem] rounded-full bg-[color-mix(in_srgb,var(--cnas-accent-500)_15%,transparent)] blur-3xl cnas-animate-float-slow" />

      {/* Language toggle */}
      <div className="absolute top-4 end-5 z-20">
        <button
          onClick={() => setLang(lang === 'fr' ? 'ar' : 'fr')}
          className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full border border-neutral-200 bg-white/80 backdrop-blur text-sm font-medium text-neutral-600 hover:bg-white hover:border-neutral-300 transition-colors"
        >
          <Languages size={15} />
          {lang === 'fr' ? 'العربية' : 'Français'}
        </button>
      </div>

      <div className="relative z-10 w-full max-w-[26rem] cnas-animate-rise">
        {/* Brand header (compact, single line) */}
        <div className="flex items-center justify-center gap-3 mb-4">
          <div className="w-11 h-11 rounded-xl bg-white border border-neutral-200 flex items-center justify-center shadow-[0_14px_30px_-12px_rgba(15,23,42,0.18)]">
            <img src="/cnas-logo.png" alt="Portail" width={32} height={32} className="w-8 h-8" draggable={false} />
          </div>
          <div className="text-start leading-tight">
            <p className="text-base font-bold text-neutral-900 tracking-tight">{t('app.brand')}</p>
            <p className="text-xs text-neutral-500">{t('auth.brand-tagline')}</p>
          </div>
        </div>

        {/* Card */}
        <div className="bg-white rounded-2xl border border-neutral-200 shadow-[0_24px_60px_-30px_rgba(15,23,42,0.35)] p-5 sm:p-6">
          <h2 className="text-xl font-bold text-neutral-900 tracking-tight">{t('auth.welcome')}</h2>
          <p className="text-sm text-neutral-500 mt-1">{t('auth.subtitle')}</p>

          <form onSubmit={handleSubmit} className="mt-5 space-y-3.5" noValidate>
            {/* Email */}
            <div>
              <label htmlFor="login-email" className="block text-sm font-medium text-neutral-700 mb-1">
                {t('auth.email')}
              </label>
              <div className="relative">
                <Mail
                  size={16}
                  className="absolute top-1/2 -translate-y-1/2 start-3 text-neutral-400 pointer-events-none"
                />
                <input
                  id="login-email"
                  type="email"
                  autoComplete="username"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (error) clearError();
                  }}
                  placeholder={t('auth.email-placeholder')}
                  className={[
                    'w-full h-10 ps-9 pe-3 rounded-lg border bg-white text-sm text-neutral-800 placeholder:text-neutral-400 outline-none transition-all duration-fast focus:shadow-[0_0_0_2px_#fff,0_0_0_4px_var(--cnas-primary-600)]',
                    emailInvalid ? 'border-error-500' : 'border-neutral-300 focus:border-primary-500',
                  ].join(' ')}
                />
              </div>
              {emailInvalid && <p className="text-xs text-error-600 mt-1">{t('auth.email-required')}</p>}
            </div>

            {/* Password */}
            <div>
              <div className="flex items-center justify-between mb-1">
                <label htmlFor="login-password" className="block text-sm font-medium text-neutral-700">
                  {t('auth.password')}
                </label>
                <button
                  type="button"
                  className="text-xs font-medium text-primary-700 hover:text-primary-800 hover:underline"
                >
                  {t('auth.forgot')}
                </button>
              </div>
              <div className="relative">
                <Lock
                  size={16}
                  className="absolute top-1/2 -translate-y-1/2 start-3 text-neutral-400 pointer-events-none"
                />
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (error) clearError();
                  }}
                  placeholder="••••••••"
                  className={[
                    'w-full h-10 ps-9 pe-10 rounded-lg border bg-white text-sm text-neutral-800 placeholder:text-neutral-400 outline-none transition-all duration-fast focus:shadow-[0_0_0_2px_#fff,0_0_0_4px_var(--cnas-primary-600)]',
                    passwordInvalid ? 'border-error-500' : 'border-neutral-300 focus:border-primary-500',
                  ].join(' ')}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((s) => !s)}
                  className="absolute top-1/2 -translate-y-1/2 end-1.5 p-1.5 rounded-md text-neutral-400 hover:text-neutral-600 hover:bg-neutral-100 transition-colors"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
              {passwordInvalid && <p className="text-xs text-error-600 mt-1">{t('auth.password-required')}</p>}
            </div>

            {/* Remember + submit on tight rows */}
            <div className="flex items-center justify-between">
              <label className="flex items-center gap-2 cursor-pointer select-none">
                <span className="relative flex items-center justify-center">
                  <input
                    type="checkbox"
                    checked={remember}
                    onChange={(e) => setRemember(e.target.checked)}
                    className="peer sr-only"
                  />
                  <span className="w-4 h-4 rounded-[5px] border border-neutral-300 bg-white peer-checked:bg-primary-600 peer-checked:border-primary-600 transition-colors flex items-center justify-center">
                    <Check size={12} className="text-white opacity-0 peer-checked:opacity-100" strokeWidth={3} />
                  </span>
                </span>
                <span className="text-sm text-neutral-600">{t('auth.remember')}</span>
              </label>
            </div>

            {/* Error */}
            {error && (
              <div className="flex items-start gap-2 px-3 py-2 rounded-lg bg-error-50 border border-error-200 cnas-animate-rise">
                <ShieldCheck size={15} className="text-error-600 flex-shrink-0 mt-0.5" />
                <p className="text-xs text-error-700">
                  {t(error === 'inactive' ? 'auth.inactive' : 'auth.invalid')}
                </p>
              </div>
            )}

            {/* Submit */}
            <button
              type="submit"
              disabled={submitting}
              className="group w-full h-10 inline-flex items-center justify-center gap-2 rounded-lg bg-primary-600 text-white text-sm font-semibold border border-transparent transition-all duration-fast hover:bg-primary-700 active:bg-primary-800 disabled:opacity-60 disabled:cursor-not-allowed focus-visible:shadow-[0_0_0_2px_#fff,0_0_0_4px_var(--cnas-primary-600)]"
            >
              {submitting ? (
                <>
                  <Loader2 size={16} className="animate-spin" />
                  {t('auth.submitting')}
                </>
              ) : (
                <>
                  {t('auth.submit')}
                  <Arrow
                    size={16}
                    className="transition-transform duration-fast group-hover:translate-x-0.5 rtl:group-hover:-translate-x-0.5"
                  />
                </>
              )}
            </button>
          </form>

          {/* Demo accounts — compact 3-up grid */}
          <div className="mt-5">
            <div className="flex items-center gap-3">
              <span className="h-px flex-1 bg-neutral-200" />
              <span className="text-[11px] font-medium uppercase tracking-wide text-neutral-400">
                {t('auth.demo-title')}
              </span>
              <span className="h-px flex-1 bg-neutral-200" />
            </div>

            <div className="mt-3 grid grid-cols-3 gap-2 cnas-stagger">
              {demoUsers.map((u) => {
                const accent = ROLE_ACCENT[u.role];
                const busy = pendingUser === u.id && submitting;
                return (
                  <button
                    key={u.id}
                    type="button"
                    disabled={submitting}
                    onClick={() => handleQuick(u)}
                    title={`${u.name} · ${u.email}`}
                    className={[
                      'group relative flex flex-col items-center gap-1.5 p-2.5 rounded-xl border border-neutral-200 bg-white transition-all duration-normal disabled:opacity-60 disabled:cursor-not-allowed',
                      accent.ring,
                    ].join(' ')}
                  >
                    <span
                      className={[
                        'w-9 h-9 rounded-lg flex items-center justify-center text-white font-semibold text-xs bg-gradient-to-br',
                        u.role === 'agent'
                          ? 'from-secondary-600 to-secondary-800'
                          : u.role === 'supervisor'
                          ? 'from-accent-500 to-accent-700'
                          : 'from-primary-600 to-primary-800',
                      ].join(' ')}
                    >
                      {busy ? <Loader2 size={15} className="animate-spin" /> : u.initials}
                    </span>
                    <span
                      className={[
                        'inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full border text-[10px] font-semibold uppercase tracking-wide',
                        accent.chip,
                      ].join(' ')}
                    >
                      <RoleIcon role={u.role} size={9} />
                      {roleShort(u.role)}
                    </span>
                    <span className="text-[10px] text-neutral-400 truncate max-w-full">
                      {u.name.split(' ')[0]}
                    </span>
                  </button>
                );
              })}
            </div>
            <p className="text-[11px] text-neutral-400 mt-2 text-center">{t('auth.demo-hint')}</p>
          </div>
        </div>

        {/* Footer */}
        <div className="mt-3 flex items-center justify-center gap-3 text-[11px] text-neutral-400">
          <span>© {new Date().getFullYear()} CNAS</span>
          <span className="w-1 h-1 rounded-full bg-neutral-300" />
          <span>{t('auth.rights')}</span>
          <span className="w-1 h-1 rounded-full bg-neutral-300" />
          <span>v1.0</span>
        </div>
      </div>
    </div>
  );
}
