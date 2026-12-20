import { useEffect, useState } from 'react';
import { CheckCircle2, AlertCircle, Info, XCircle, X } from 'lucide-react';

type ToastType = 'success' | 'error' | 'info' | 'warning';

interface Toast {
  id: string;
  type: ToastType;
  message: string;
  duration?: number;
}

let toastListeners: ((toast: Toast) => void)[] = [];

export function toast(type: ToastType, message: string, duration = 4000) {
  const t: Toast = { id: crypto.randomUUID(), type, message, duration };
  toastListeners.forEach((fn) => fn(t));
}

export const toastSuccess = (msg: string) => toast('success', msg);
export const toastError = (msg: string) => toast('error', msg);
export const toastInfo = (msg: string) => toast('info', msg);
export const toastWarning = (msg: string) => toast('warning', msg);

const iconMap: Record<ToastType, React.ReactNode> = {
  success: <CheckCircle2 size={18} className="text-success-600" />,
  error: <XCircle size={18} className="text-error-600" />,
  info: <Info size={18} className="text-secondary-600" />,
  warning: <AlertCircle size={18} className="text-warning-600" />,
};

const bgMap: Record<ToastType, string> = {
  success: 'border-success-200 bg-success-50',
  error: 'border-error-200 bg-error-50',
  info: 'border-secondary-200 bg-secondary-50',
  warning: 'border-warning-200 bg-warning-50',
};

export function ToastContainer() {
  const [toasts, setToasts] = useState<Toast[]>([]);

  useEffect(() => {
    const listener = (t: Toast) => {
      setToasts((prev) => [...prev, t]);
      if (t.duration) {
        setTimeout(() => {
          setToasts((prev) => prev.filter((x) => x.id !== t.id));
        }, t.duration);
      }
    };
    toastListeners.push(listener);
    return () => {
      toastListeners = toastListeners.filter((fn) => fn !== listener);
    };
  }, []);

  const dismiss = (id: string) => setToasts((prev) => prev.filter((x) => x.id !== id));

  return (
    <div className="fixed bottom-4 right-4 z-[60] flex flex-col gap-2 max-w-sm">
      {toasts.map((t) => (
        <div
          key={t.id}
          className={[
            'flex items-start gap-2.5 px-4 py-3 rounded-md border shadow-md cnas-animate-slide-up',
            bgMap[t.type],
          ].join(' ')}
        >
          <span className="flex-shrink-0 mt-0.5">{iconMap[t.type]}</span>
          <p className="flex-1 text-sm text-neutral-800">{t.message}</p>
          <button
            onClick={() => dismiss(t.id)}
            className="flex-shrink-0 text-neutral-400 hover:text-neutral-600"
          >
            <X size={14} />
          </button>
        </div>
      ))}
    </div>
  );
}
