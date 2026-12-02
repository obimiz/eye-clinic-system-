"use client";

import { createContext, useCallback, useContext, useMemo, useRef, useState } from "react";
import { AlertCircle, AlertTriangle, CheckCircle2, Info, X } from "lucide-react";

const ToastContext = createContext({
  notify: () => {},
  success: () => {},
  error: () => {},
  info: () => {},
  warning: () => {},
});

const STYLES = {
  success: {
    wrap: "border-emerald-200 bg-white text-zinc-900",
    icon: "text-emerald-600",
    Icon: CheckCircle2,
  },
  error: {
    wrap: "border-rose-200 bg-white text-zinc-900",
    icon: "text-rose-600",
    Icon: AlertCircle,
  },
  warning: {
    wrap: "border-amber-200 bg-white text-zinc-900",
    icon: "text-amber-600",
    Icon: AlertTriangle,
  },
  info: {
    wrap: "border-sky-200 bg-white text-zinc-900",
    icon: "text-sky-600",
    Icon: Info,
  },
};

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const idRef = useRef(0);

  const dismiss = useCallback((id) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const notify = useCallback(
    ({ title, description, type = "info", duration = 4000 }) => {
      const id = ++idRef.current;
      setToasts((prev) => [...prev.slice(-3), { id, title, description, type }]);
      if (duration > 0) {
        window.setTimeout(() => {
          setToasts((prev) => prev.filter((item) => item.id !== id));
        }, duration);
      }
      return id;
    },
    []
  );

  const api = useMemo(
    () => ({
      notify,
      success: (title, description) => notify({ title, description, type: "success" }),
      error: (title, description) => notify({ title, description, type: "error", duration: 5500 }),
      info: (title, description) => notify({ title, description, type: "info" }),
      warning: (title, description) => notify({ title, description, type: "warning", duration: 5000 }),
    }),
    [notify]
  );

  return (
    <ToastContext.Provider value={api}>
      {children}
      <div
        aria-live="polite"
        aria-atomic="false"
        className="pointer-events-none fixed bottom-4 right-4 z-[60] flex w-full max-w-sm flex-col gap-2 px-4 sm:px-0"
      >
        {toasts.map((item) => {
          const cfg = STYLES[item.type] || STYLES.info;
          const Icon = cfg.Icon;
          return (
            <div
              key={item.id}
              role="status"
              className={`animate-toast-in pointer-events-auto flex items-start gap-3 rounded-xl border p-3.5 shadow-lg ${cfg.wrap}`}
            >
              <Icon className={`mt-0.5 size-4 shrink-0 ${cfg.icon}`} />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold leading-snug">{item.title}</p>
                {item.description && (
                  <p className="mt-0.5 text-xs text-zinc-600">{item.description}</p>
                )}
              </div>
              <button
                type="button"
                aria-label="Dismiss notification"
                onClick={() => dismiss(item.id)}
                className="rounded p-0.5 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700"
              >
                <X className="size-3.5" />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export const useToast = () => useContext(ToastContext);
