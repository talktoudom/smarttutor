import React, { createContext, useContext, useMemo, useState, useCallback } from "react";

const ToastCtx = createContext(null);

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]); // [{id, msg, type}]

  const remove = useCallback((id) => {
    setToasts((t) => t.filter((x) => x.id !== id));
  }, []);

  const push = useCallback((msg, type = "info", duration = 2200) => {
    const id = `${Date.now()}-${Math.random()}`;
    setToasts((t) => [...t, { id, msg, type }]);
    // auto-dismiss
    setTimeout(() => remove(id), duration);
  }, [remove]);

  const api = useMemo(() => ({
    show: push,
    success: (m, d) => push(m, "success", d),
    error: (m, d) => push(m, "error", d),
    info: (m, d) => push(m, "info", d),
  }), [push]);

  return (
    <ToastCtx.Provider value={api}>
      {children}
      {/* Render toasts */}
      <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-50 flex flex-col gap-2">
        {toasts.map(({ id, msg, type }) => {
          const base = "px-4 py-2 rounded shadow text-sm backdrop-blur bg-white/90 dark:bg-gray-800/90 border";
          const cls = type === "success"
            ? `${base} border-emerald-300`
            : type === "error"
            ? `${base} border-red-300`
            : `${base} border-gray-300`;
          return (
            <div key={id} className={cls} role="status">
              {msg}
            </div>
          );
        })}
      </div>
    </ToastCtx.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastCtx);
  if (!ctx) throw new Error("useToast must be used inside <ToastProvider>");
  return ctx;
}
