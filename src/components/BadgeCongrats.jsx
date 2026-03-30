// src/components/BadgeCongrats.jsx
import React, { useEffect } from "react";
import { createPortal } from "react-dom";

export default function BadgeCongrats({ badges = [], onClose }) {
  const open = Array.isArray(badges) && badges.length > 0;
  if (!open) return null;

  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose?.();
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  const modal = (
    <div className="fixed inset-0 z-50 flex items-center justify-center" aria-modal="true" role="dialog">
      {/* Backdrop */}
      <div className="absolute inset-0 bg-black/50" onClick={onClose} />

      {/* Modal */}
      <div className="relative w-full max-w-lg mx-4 rounded-2xl bg-white dark:bg-gray-900 shadow-xl ring-1 ring-black/5">
        {/* Header */}
        <div className="px-6 pt-6">
          <div className="flex items-start justify-between">
            <div>
              <h3 className="text-xl font-bold">
                🎉 New badge{badges.length > 1 ? "s" : ""} unlocked!
              </h3>
              <p className="text-sm text-gray-600 dark:text-gray-300">
                Keep going — you’re on a roll.
              </p>
            </div>
            <button
              onClick={onClose}
              className="ml-4 inline-flex h-8 w-8 items-center justify-center rounded-full hover:bg-gray-100 dark:hover:bg-gray-800"
              aria-label="Close"
              title="Close"
            >
              ✖
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="px-6 py-4">
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
            {badges.map((b) => (
              <div key={b.id} className="rounded-xl border p-3 text-center">
                <div className={`mx-auto mb-2 flex h-12 w-12 items-center justify-center rounded-full text-2xl ${b.color || "bg-gray-100 text-gray-700"}`}>
                  {b.icon || "🏅"}
                </div>
                <div className="text-sm font-semibold leading-tight">{b.name}</div>
                {b.meta?.percentage != null && (
                  <div className="text-[11px] text-gray-500 mt-0.5">
                    {Math.round(b.meta.percentage)}%
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 pb-6 pt-2 flex items-center justify-end gap-2">
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-lg border hover:bg-gray-50 dark:hover:bg-gray-800"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );

  return createPortal(modal, document.body);
}

