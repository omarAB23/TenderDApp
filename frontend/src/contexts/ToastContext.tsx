import React, { createContext, useContext, useState, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { CheckCircle2, AlertTriangle, XCircle, Info, X } from 'lucide-react';

export type ToastType = 'success' | 'error' | 'warning' | 'info';

export interface Toast {
  id: string;
  type: ToastType;
  title: string;
  message?: string;
}

interface ToastContextType {
  showToast: (type: ToastType, title: string, message?: string) => void;
  success: (title: string, message?: string) => void;
  error: (title: string, message?: string) => void;
  warning: (title: string, message?: string) => void;
  info: (title: string, message?: string) => void;
}

const ToastContext = createContext<ToastContextType | undefined>(undefined);

export const ToastProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [toasts, setToasts] = useState<Toast[]>([]);

  const removeToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showToast = useCallback((type: ToastType, title: string, message?: string) => {
    const id = Math.random().toString(36).substring(2, 9);
    setToasts((prev) => [...prev, { id, type, title, message }]);

    setTimeout(() => {
      removeToast(id);
    }, 5000);
  }, [removeToast]);

  const success = useCallback((title: string, message?: string) => showToast('success', title, message), [showToast]);
  const error = useCallback((title: string, message?: string) => showToast('error', title, message), [showToast]);
  const warning = useCallback((title: string, message?: string) => showToast('warning', title, message), [showToast]);
  const info = useCallback((title: string, message?: string) => showToast('info', title, message), [showToast]);

  return (
    <ToastContext.Provider value={{ showToast, success, error, warning, info }}>
      {children}
      {typeof document !== 'undefined' &&
        createPortal(
          <div className="fixed bottom-5 right-5 z-[110] flex flex-col gap-2.5 max-w-sm w-full px-4 sm:px-0 pointer-events-none">
            {toasts.map((t) => {
              const styles = {
                success: {
                  icon: <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />,
                  iconBg: 'bg-emerald-50 dark:bg-emerald-500/15 border-emerald-200 dark:border-emerald-400/30',
                  border: 'border-emerald-200 dark:border-emerald-500/30',
                  accent: 'bg-emerald-500',
                },
                error: {
                  icon: <XCircle className="w-4 h-4 text-rose-600 dark:text-rose-400" />,
                  iconBg: 'bg-rose-50 dark:bg-rose-500/15 border-rose-200 dark:border-rose-400/30',
                  border: 'border-rose-200 dark:border-rose-500/30',
                  accent: 'bg-rose-500',
                },
                warning: {
                  icon: <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400" />,
                  iconBg: 'bg-amber-50 dark:bg-amber-500/15 border-amber-200 dark:border-amber-400/30',
                  border: 'border-amber-200 dark:border-amber-500/30',
                  accent: 'bg-amber-500',
                },
                info: {
                  icon: <Info className="w-4 h-4 text-teal-600 dark:text-teal-400" />,
                  iconBg: 'bg-teal-50 dark:bg-teal-500/15 border-teal-200 dark:border-teal-400/30',
                  border: 'border-teal-200 dark:border-teal-500/30',
                  accent: 'bg-teal-500',
                },
              }[t.type];

              return (
                <div
                  key={t.id}
                  className={`pointer-events-auto relative overflow-hidden flex items-start gap-3 p-4 rounded-2xl border ${styles.border} bg-white dark:bg-[#121B24] shadow-[0_16px_40px_-8px_rgba(15,23,42,0.18)] dark:shadow-[0_18px_42px_-8px_rgba(0,0,0,0.75)] animate-fade-up`}
                >
                  <span className={`absolute left-0 top-0 bottom-0 w-1.5 ${styles.accent}`} />
                  <div className={`w-8 h-8 rounded-xl border ${styles.iconBg} flex items-center justify-center shrink-0 ml-1`}>
                    {styles.icon}
                  </div>
                  <div className="flex-1 min-w-0 pt-0.5">
                    <h4 className="font-bold text-xs sm:text-sm leading-tight text-slate-900 dark:text-white">{t.title}</h4>
                    {t.message && (
                      <p className="text-xs mt-1 text-slate-600 dark:text-slate-300 leading-relaxed break-words">{t.message}</p>
                    )}
                  </div>
                  <button
                    onClick={() => removeToast(t.id)}
                    className="text-slate-400 hover:text-slate-700 dark:hover:text-white transition-colors p-1 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                    aria-label="Fermer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              );
            })}
          </div>,
          document.body
        )}
    </ToastContext.Provider>
  );
};

export const useToast = () => {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error('useToast must be used within a ToastProvider');
  }
  return context;
};
