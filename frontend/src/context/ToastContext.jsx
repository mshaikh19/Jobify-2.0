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
      <div className="fixed top-6 right-6 z-50 flex flex-col gap-2 pointer-events-none">
        {toasts.map((t) => {
          const cfg = typeConfig[t.type] || typeConfig.info;
          return (
            <div
              key={t.id}
              className={`flex items-start gap-2.5 px-4 py-3 rounded-2xl shadow-2xl border border-white/20 text-xs font-bold ${cfg.bg} ${cfg.text} animate-fadeIn pointer-events-auto`}
              style={{ animationDelay: `${toasts.indexOf(t) * 0.1}s` }}
            >
              <span className={`material-symbols-outlined text-lg ${cfg.ring}`}>{cfg.icon}</span>
              <span>{t.message}</span>
              <button
                onClick={() => removeToast(t.id)}
                className="ml-2 p-1 hover:bg-white/20 rounded-full text-xs"
              >
                <span className="material-symbols-outlined text-xs">close</span>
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
