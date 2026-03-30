import React, { useEffect, useState } from "react";
import { auth, db } from "../firebase";
import { doc, onSnapshot } from "firebase/firestore";
import { FREE_DAILY_QUESTION_LIMIT, isProUser } from "../lib/usageLimits";

export default function DailyQuotaChip() {
  const [remaining, setRemaining] = useState(null);
  const [pro, setPro] = useState(false);

  useEffect(() => {
    let unsub = () => {};
    (async () => {
      const u = auth.currentUser;
      const dayKey = new Date().toISOString().slice(0, 10);

      const _isPro = await isProUser();
      setPro(_isPro);
      if (_isPro || !u) {
        setRemaining(null);
        return;
      }

      const ref = doc(db, "users", u.uid, "meta", "usage");
      unsub = onSnapshot(ref, (snap) => {
        const d = snap.exists() ? snap.data() : {};
        const used = d.day === dayKey ? (d.used || 0) : 0;
        setRemaining(Math.max(0, FREE_DAILY_QUESTION_LIMIT - used));
      }, () => {
        // If snapshot fails, fallback to local
        try {
          const raw = localStorage.getItem("usageLocal") || "{}";
          const u = JSON.parse(raw);
          const rec = u[dayKey] || { used: 0 };
          setRemaining(Math.max(0, FREE_DAILY_QUESTION_LIMIT - (rec.used || 0)));
        } catch {
          setRemaining(null);
        }
      });
    })();
    return () => unsub();
  }, []);

  if (pro) return null;
  if (remaining == null) return null;

  return (
    <span className="text-xs px-2 py-1 rounded bg-gray-100 dark:bg-gray-700">
      Free: {remaining} left today
    </span>
  );
}
