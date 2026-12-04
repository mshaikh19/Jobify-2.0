import React, { createContext, useContext, useState, useCallback } from 'react';

const ToastContext = createContext(null);

export const ToastProvider = ({ children }) => {
  const [toasts, setToasts] = useState([]);

  const addToast = useCallback((message, type = 'info', duration = 4000) => {
    const id = Date.now() + Math.random();
    setToasts(prev => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts(prev => prev.filter(t => t.id !== id));
    }, duration);
    return id;
  }, []);

  const showError = useCallback((msg, duration) => addToast(msg, 'error', duration), [addToast]);
  const showSuccess = useCallback((msg, duration) => addToast(msg, 'success', duration), [addToast]);
  const showInfo = useCallback((msg, duration) => addToast(msg, 'info', duration), [addToast]);
  const showWarning = useCallback((msg, duration) => addToast(msg, 'warning', duration), [addToast]);

  const removeToast = useCallback((id) => {
    setToasts(prev => prev.filter(t => t.id !== id));
  }, []);

  const typeConfig = {
    error: { bg: 'bg-rose-500', text: 'text-on-secondary-fixed', icon: 'error', ring: 'ring-rose-500/20' },
    success: { bg: 'bg-emerald-500', text: 'text-on-secondary-fixed', icon: 'check_circle', ring: 'ring-emerald-500/20' },
    info: { bg: 'bg-primary', text: 'text-on-primary-container', icon: 'info', ring: 'ring-primary/20' },
    warning: { bg: 'bg-amber-500', text: 'text-on-secondary-fixed', icon: 'warning', ring: 'ring-amber-500/20' },
  };

  return (
    <ToastContext.Provider value={{ showError, showSuccess, showInfo, showWarning }}>
      {children}
      <div className="fixed top-6 left-1/2 -translate-x-1/2 z-50 flex flex-col gap-2 pointer-events-none items-center">
        {toasts.map((t) => {
          const cfg = typeConfig[t.type] || typeConfig.info;
          return (
            <div
              key={t.id}
              className={`flex items-center gap-3 px-5 py-3.5 rounded-2xl shadow-2xl border border-white/20 text-sm font-semibold ${cfg.bg} ${cfg.text} animate-fadeIn pointer-events-auto min-w-[260px] justify-between`}
              style={{ animationDelay: `${toasts.indexOf(t) * 0.1}s` }}
            >
              <div className="flex items-center gap-2.5">
                <span className="material-symbols-outlined text-xl">{cfg.icon}</span>
                <span>{t.message}</span>
              </div>
              <button
                onClick={() => removeToast(t.id)}
                className="ml-3 p-1 hover:bg-white/20 rounded-full"
              >
                <span className="material-symbols-outlined text-sm">close</span>
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
};

export const useToast = () => {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error('useToast must be used within a ToastProvider');
  }
  return ctx;
};
