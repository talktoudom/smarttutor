// src/context/ProgressContext.jsx
import React, { createContext, useContext, useState, useEffect } from "react";
import { saveProgressToCloud } from "../lib/progressSync.js"; // best-effort cloud mirror

const ProgressContext = createContext();

export function useProgress() {
  return useContext(ProgressContext);
}

export function ProgressProvider({ children }) {
  const [progress, setProgress] = useState({});

  // 1) Load from localStorage on first mount
  useEffect(() => {
    try {
      const stored = JSON.parse(localStorage.getItem("progress") || "{}");
      setProgress(stored || {});
    } catch (err) {
      console.error("❌ Failed to parse progress from localStorage:", err);
    }
  }, []);

  // 2) Listen for cloud updates pushed by progressSync.subscribeRealtimeCloudToLocal()
  //    That code updates localStorage('progress') and dispatches `cloudProgressUpdated`.
  useEffect(() => {
    const onCloud = () => {
      try {
        const stored = JSON.parse(localStorage.getItem("progress") || "{}");
        setProgress(stored || {});
      } catch {
        // ignore parse errors; keep current state
      }
    };
    window.addEventListener("cloudProgressUpdated", onCloud);
    return () => window.removeEventListener("cloudProgressUpdated", onCloud);
  }, []);

  // 3) Also react to cross-tab/local changes to `progress` (e.g., another tab)
  useEffect(() => {
    const onStorage = (e) => {
      if (e.key === "progress") {
        try {
          const stored = JSON.parse(e.newValue || "{}");
          setProgress(stored || {});
        } catch {
          // ignore
        }
      }
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  // 4) Persist any in-memory changes back to localStorage
  useEffect(() => {
    try {
      localStorage.setItem("progress", JSON.stringify(progress || {}));
    } catch (err) {
      console.warn("⚠️ Could not persist progress locally:", err);
    }
  }, [progress]);

  // 5) Public updater: update in memory, persist locally, and mirror to cloud
  const updateProgress = (subject, score) => {
    const numeric = Number(score);
    setProgress((prev) => {
      const next = { ...(prev || {}), [subject]: isNaN(numeric) ? 0 : numeric };
      // Fire-and-forget cloud write (won't throw if offline / anon)
      saveProgressToCloud(next);
      return next;
    });
  };

  return (
    <ProgressContext.Provider value={{ progress, updateProgress }}>
      {children}
    </ProgressContext.Provider>
  );
}


