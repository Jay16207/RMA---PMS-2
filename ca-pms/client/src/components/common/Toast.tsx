import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import { ToastVariant, useToast } from '../../context/ToastContext';

const VARIANT_STYLES: Record<
  ToastVariant,
  { container: string; icon: JSX.Element }
> = {
  success: {
    container: 'bg-emerald-950 text-white border-emerald-800',
    icon: <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />,
  },
  error: {
    container: 'bg-rose-950 text-white border-rose-800',
    icon: <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />,
  },
  info: {
    container: 'bg-[#1e3a5f] text-white border-[#152b47]',
    icon: <Info className="w-4 h-4 text-sky-300 shrink-0" />,
  },
};

export function ToastContainer() {
  const { toasts, dismissToast } = useToast();

  if (toasts.length === 0) return null;

  return (
    <div className="fixed bottom-5 right-5 z-[60] flex flex-col gap-2.5 max-w-sm w-full pointer-events-none">
      {toasts.map((toast) => {
        const style = VARIANT_STYLES[toast.variant];
        return (
          <div
            key={toast.id}
            className={`pointer-events-auto flex items-center gap-3 px-4 py-3 rounded-xl border shadow-lg text-sm font-medium ${style.container}`}
          >
            {style.icon}
            <span className="flex-1">{toast.message}</span>
            <button
              type="button"
              onClick={() => dismissToast(toast.id)}
              className="text-white/70 hover:text-white transition-colors"
              aria-label="Dismiss notification"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
