// src/lib/usageLimits.js
import { auth, db } from "../firebase";
import { doc, getDoc, runTransaction, serverTimestamp, setDoc } from "firebase/firestore";

/** Change this anytime */
export const FREE_DAILY_QUESTION_LIMIT = 30;

/** True if subscription doc indicates active plan != free */
export async function isProUser() {
  const uid = auth.currentUser?.uid;
  if (!uid) return false;
  try {
    const snap = await getDoc(doc(db, "users", uid, "meta", "subscription"));
    const d = snap.exists() ? snap.data() : {};
    return d?.status === "active" && (d?.plan && d.plan !== "free");
  } catch {
    return false;
  }
}

/**
 * Attempt to reserve `count` questions for today.
 * Returns { ok: boolean, remaining: number, used: number, limit: number, reason?: string }
 *
 * Firestore doc shape:
 * users/{uid}/meta/usage
 *   day: "YYYY-MM-DD"
 *   used: number
 *   updatedAt: serverTimestamp
 */
export async function reserveQuestions(count) {
  const uid = auth.currentUser?.uid;
  if (!uid) {
    // Fallback to localStorage if somehow no auth (shouldn't happen since you anon sign-in)
    return reserveLocal(count);
  }

  // Pro users: unlimited
  if (await isProUser()) {
    return { ok: true, remaining: Infinity, used: 0, limit: Infinity };
  }

  const today = new Date();
  const dayKey = today.toISOString().slice(0, 10); // YYYY-MM-DD
  const ref = doc(db, "users", uid, "meta", "usage");
  const limit = FREE_DAILY_QUESTION_LIMIT;

  try {
    const result = await runTransaction(db, async (tx) => {
      const snap = await tx.get(ref);
      let data = snap.exists() ? snap.data() : { day: dayKey, used: 0 };
      // reset if day changed
      if (data.day !== dayKey) {
        data = { day: dayKey, used: 0 };
      }
      const nextUsed = (data.used || 0) + count;
      if (nextUsed > limit) {
        const remaining = Math.max(0, limit - (data.used || 0));
        // Write back day/used just to keep doc fresh
        tx.set(ref, { ...data, used: data.used || 0, updatedAt: serverTimestamp() }, { merge: true });
        return { ok: false, remaining, used: data.used || 0, limit };
      }
      // Allow and commit
      tx.set(ref, { day: dayKey, used: nextUsed, updatedAt: serverTimestamp() }, { merge: true });
      return { ok: true, remaining: limit - nextUsed, used: nextUsed, limit };
    });

    return result;
  } catch (e) {
    // If transaction fails (offline, rules), fallback to local
    return reserveLocal(count);
  }
}

/** Local-only fallback using localStorage if Firestore fails or no auth */
function reserveLocal(count) {
  try {
    const limit = FREE_DAILY_QUESTION_LIMIT;
    const dayKey = new Date().toISOString().slice(0, 10);
    const raw = localStorage.getItem("usageLocal") || "{}";
    const u = JSON.parse(raw);
    const rec = u[dayKey] || { used: 0 };
    const next = rec.used + count;
    if (next > limit) {
      const remaining = Math.max(0, limit - rec.used);
      u[dayKey] = { used: rec.used };
      localStorage.setItem("usageLocal", JSON.stringify(u));
      return { ok: false, remaining, used: rec.used, limit, reason: "local" };
    }
    u[dayKey] = { used: next };
    localStorage.setItem("usageLocal", JSON.stringify(u));
    return { ok: true, remaining: limit - next, used: next, limit };
  } catch {
    // If even local fails, allow (don’t block the user due to storage issues)
    return { ok: true, remaining: Infinity, used: 0, limit: Infinity };
  }
}
