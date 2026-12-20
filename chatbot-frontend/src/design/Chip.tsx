interface ChipProps {
  label: string;
  active?: boolean;
  onClick?: () => void;
  count?: number;
  icon?: React.ReactNode;
}

export function Chip({ label, active, onClick, count, icon }: ChipProps) {
  return (
    <button
      onClick={onClick}
      className={[
        'inline-flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium rounded-full border transition-all duration-fast cnas-transition',
        active
          ? 'bg-primary-600 text-white border-primary-600'
          : 'bg-white text-neutral-600 border-neutral-300 hover:border-neutral-400 hover:bg-neutral-50',
      ].join(' ')}
    >
      {icon && <span className="flex-shrink-0">{icon}</span>}
      {label}
      {count !== undefined && (
        <span
          className={[
            'tnum text-xs px-1.5 py-0.5 rounded-full',
            active ? 'bg-white/20 text-white' : 'bg-neutral-100 text-neutral-500',
          ].join(' ')}
        >
          {count}
        </span>
      )}
    </button>
  );
}
