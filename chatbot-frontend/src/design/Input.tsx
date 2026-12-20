import { forwardRef, type InputHTMLAttributes, type TextareaHTMLAttributes, type SelectHTMLAttributes } from 'react';

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  hint?: string;
  required?: boolean;
}

const baseFieldClasses =
  'w-full bg-white border border-neutral-300 rounded-md text-sm text-neutral-800 placeholder:text-neutral-500 transition-all duration-fast focus:border-primary-500 focus:shadow-[0_0_0_2px_#fff,0_0_0_4px_var(--cnas-primary-600)] focus:outline-none disabled:bg-neutral-100 disabled:text-neutral-400';

export const Input = forwardRef<HTMLInputElement, InputProps>(
  ({ label, error, hint, required, className = '', id, ...props }, ref) => {
    const inputId = id || props.name;
    return (
      <div className="flex flex-col gap-1">
        {label && (
          <label htmlFor={inputId} className="text-sm font-medium text-neutral-700">
            {label}
            {required && <span className="text-error-600 ml-0.5">*</span>}
          </label>
        )}
        <input
          ref={ref}
          id={inputId}
          className={[baseFieldClasses, 'px-3', error ? 'border-error-500 focus:border-error-500 focus:shadow-[0_0_0_2px_#fff,0_0_0_4px_var(--cnas-error-600)]' : '', className].filter(Boolean).join(' ')}
          style={{ height: 'var(--cnas-input-height)' }}
          {...props}
        />
        {error && <span className="text-xs text-error-600">{error}</span>}
        {hint && !error && <span className="text-xs text-neutral-500">{hint}</span>}
      </div>
    );
  }
);
Input.displayName = 'Input';

interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  error?: string;
  hint?: string;
  required?: boolean;
}

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ label, error, hint, required, className = '', id, ...props }, ref) => {
    const inputId = id || props.name;
    return (
      <div className="flex flex-col gap-1">
        {label && (
          <label htmlFor={inputId} className="text-sm font-medium text-neutral-700">
            {label}
            {required && <span className="text-error-600 ml-0.5">*</span>}
          </label>
        )}
        <textarea
          ref={ref}
          id={inputId}
          className={[baseFieldClasses, 'px-3 py-2 resize-y min-h-[80px]', error ? 'border-error-500' : '', className].filter(Boolean).join(' ')}
          {...props}
        />
        {error && <span className="text-xs text-error-600">{error}</span>}
        {hint && !error && <span className="text-xs text-neutral-500">{hint}</span>}
      </div>
    );
  }
);
Textarea.displayName = 'Textarea';

interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  error?: string;
  hint?: string;
  required?: boolean;
  options: { value: string; label: string }[];
}

export const Select = forwardRef<HTMLSelectElement, SelectProps>(
  ({ label, error, hint, required, options, className = '', id, ...props }, ref) => {
    const inputId = id || props.name;
    return (
      <div className="flex flex-col gap-1">
        {label && (
          <label htmlFor={inputId} className="text-sm font-medium text-neutral-700">
            {label}
            {required && <span className="text-error-600 ml-0.5">*</span>}
          </label>
        )}
        <select
          ref={ref}
          id={inputId}
          className={[baseFieldClasses, 'px-3 cursor-pointer', error ? 'border-error-500' : '', className].filter(Boolean).join(' ')}
          style={{ height: 'var(--cnas-input-height)' }}
          {...props}
        >
          {options.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
        {error && <span className="text-xs text-error-600">{error}</span>}
        {hint && !error && <span className="text-xs text-neutral-500">{hint}</span>}
      </div>
    );
  }
);
Select.displayName = 'Select';
