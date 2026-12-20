interface KpiCardProps {
  label: string;
  value: string | number;
  hint?: string;
  trend?: { value: string; direction: 'up' | 'down' | 'flat' };
  icon?: React.ReactNode;
  color?: 'primary' | 'secondary' | 'accent' | 'success' | 'warning' | 'error' | 'neutral';
  /** Makes the whole card a button (navigation shortcut from the dashboard). */
  onClick?: () => void;
}

const colorAccent: Record<string, string> = {
  primary: 'text-primary-600 bg-primary-50',
  secondary: 'text-secondary-700 bg-secondary-50',
  accent: 'text-accent-600 bg-accent-50',
  success: 'text-success-600 bg-success-50',
  warning: 'text-warning-600 bg-warning-50',
  error: 'text-error-600 bg-error-50',
  neutral: 'text-neutral-600 bg-neutral-100',
};

export function KpiCard({ label, value, hint, trend, icon, color = 'primary', onClick }: KpiCardProps) {
  const trendColor =
    trend?.direction === 'up'
      ? 'text-success-600'
      : trend?.direction === 'down'
      ? 'text-error-600'
      : 'text-neutral-500';

  const inner = (
    <>
      {icon && (
        <div className={`flex-shrink-0 w-10 h-10 rounded-md flex items-center justify-center ${colorAccent[color]}`}>
          {icon}
        </div>
      )}
      <div className="flex-1 min-w-0">
        <p className="text-xs font-medium text-neutral-500 uppercase tracking-wide">{label}</p>
        <p className="text-2xl font-semibold text-neutral-900 tnum mt-1">{value}</p>
        <div className="flex items-center gap-2 mt-1">
          {trend && <span className={`text-xs font-medium tnum ${trendColor}`}>{trend.value}</span>}
          {hint && <span className="text-xs text-neutral-400 truncate">{hint}</span>}
        </div>
      </div>
    </>
  );

  const shell = 'bg-white rounded-lg border border-neutral-200 p-4 flex items-start gap-3 transition-shadow hover:shadow-md';

  return onClick ? (
    <button type="button" onClick={onClick} className={`${shell} w-full text-start cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary-600`}>
      {inner}
    </button>
  ) : (
    <div className={shell}>{inner}</div>
  );
}
