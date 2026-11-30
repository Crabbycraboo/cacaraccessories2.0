import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { AlertTriangle, CheckCircle2, Loader2, X } from 'lucide-react';

/* ------------------------------------------------------------------ Modal */
export function Modal({ onClose, title, subtitle, children, footer, size = 'lg' }) {
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [onClose]);

  const widths = { md: 'sm:max-w-lg', lg: 'sm:max-w-3xl', xl: 'sm:max-w-5xl' };
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4">
      <div className="absolute inset-0 bg-black/75 backdrop-blur-sm" onClick={onClose} />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={`relative flex max-h-[94dvh] w-full ${widths[size]} flex-col rounded-t-2xl border border-ink-500 bg-ink-800 shadow-2xl sm:rounded-2xl`}
      >
        <header className="flex items-start justify-between gap-4 border-b border-ink-600 px-5 py-4">
          <div>
            <h2 className="text-xl font-semibold">{title}</h2>
            {subtitle && <p className="mt-0.5 text-sm text-zinc-400">{subtitle}</p>}
          </div>
          <button className="btn-icon -mr-1 shrink-0" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </header>
        <div className="overflow-y-auto px-5 py-4">{children}</div>
        {footer && <footer className="flex flex-wrap items-center justify-end gap-2 border-t border-ink-600 px-5 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">{footer}</footer>}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ Field */
export function Field({ label, hint, children, className = '' }) {
  return (
    <label className={`block ${className}`}>
      <span className="label">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-ink-400">{hint}</span>}
    </label>
  );
}

/* ---------------------------------------------------------------- Spinner */
export const Spinner = ({ size = 18 }) => <Loader2 size={size} className="animate-spin" />;

export function FullSpinner() {
  return (
    <div className="grid min-h-dvh place-items-center text-beam-400">
      <Spinner size={28} />
    </div>
  );
}

export function Empty({ icon: Icon, title, children }) {
  return (
    <div className="panel flex flex-col items-center gap-2 px-6 py-12 text-center">
      {Icon && <Icon size={30} className="text-ink-400" />}
      <p className="font-display text-xl text-white">{title}</p>
      <p className="max-w-sm text-sm text-zinc-400">{children}</p>
    </div>
  );
}

/* ------------------------------------------------------------------ Toast */
const ToastCtx = createContext(() => {});
export const useToast = () => useContext(ToastCtx);

export function ToastProvider({ children }) {
  const [items, setItems] = useState([]);
  const id = useRef(0);

  const push = useCallback((message, type = 'success') => {
    const key = ++id.current;
    setItems((l) => [...l, { key, message, type }]);
    setTimeout(() => setItems((l) => l.filter((t) => t.key !== key)), type === 'error' ? 6000 : 3000);
  }, []);

  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div className="pointer-events-none fixed inset-x-0 bottom-20 z-[60] flex flex-col items-center gap-2 px-4 sm:bottom-6 sm:items-end sm:px-6" aria-live="polite">
        {items.map((t) => (
          <div
            key={t.key}
            className={`pointer-events-auto flex max-w-md items-start gap-2 rounded-lg border px-3.5 py-2.5 text-sm shadow-xl ${
              t.type === 'error' ? 'border-red-500/40 bg-red-950/90 text-red-100' : 'border-beam-500/40 bg-ink-700 text-white'
            }`}
          >
            {t.type === 'error' ? <AlertTriangle size={16} className="mt-0.5 shrink-0 text-red-400" /> : <CheckCircle2 size={16} className="mt-0.5 shrink-0 text-beam-400" />}
            <span>{t.message}</span>
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}
