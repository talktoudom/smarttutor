// src/lib/progressSync.js
import { auth, db } from "../firebase.js";
import {
  collection,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  setDoc,
  serverTimestamp,
  writeBatch,
  query,
  orderBy,
} from "firebase/firestore";

/**
 * Where we store things in Firestore:
 * - users/{uid}/attempts/{attemptId}   (one doc per attempt)
 * - users/{uid}/meta/progress          (single doc with subject -> score%)
 */

// ---------- Save (one-off) ----------

export async function saveAttemptToCloud(attempt) {
  const u = auth.currentUser;
  if (!u) return; // no-op if not signed in (anon also fine, but you can skip if you want)
  try {
    const ref = doc(db, "users", u.uid, "attempts", attempt.id);
    await setDoc(
      ref,
      {
        ...attempt,
        _source: "app",
        updatedAt: serverTimestamp(),
        createdAt: attempt.createdAt || serverTimestamp(),
      },
      { merge: true }
    );
  } catch (e) {
    console.warn("saveAttemptToCloud failed:", e);
  }
}

export async function saveProgressToCloud(progressObj) {
  const u = auth.currentUser;
  if (!u) return;
  try {
    const ref = doc(db, "users", u.uid, "meta", "progress");
    await setDoc(
      ref,
      { progress: progressObj || {}, updatedAt: serverTimestamp() },
      { merge: true }
    );
  } catch (e) {
    console.warn("saveProgressToCloud failed:", e);
  }
}

// ---------- Fetch (one-off) ----------

export async function fetchAttemptsFromCloud() {
  const u = auth.currentUser;
  if (!u) return [];
  try {
    const col = collection(db, "users", u.uid, "attempts");
    const q = query(col, orderBy("timestamp", "desc"));
    const snap = await getDocs(q);
    const out = [];
    snap.forEach((d) => out.push({ id: d.id, ...d.data() }));
    return out;
  } catch (e) {
    console.warn("fetchAttemptsFromCloud failed:", e);
    return [];
  }
}

export async function fetchProgressFromCloud() {
  const u = auth.currentUser;
  if (!u) return {};
  try {
    const ref = doc(db, "users", u.uid, "meta", "progress");
    const snap = await getDoc(ref);
    return snap.exists() ? snap.data().progress || {} : {};
  } catch (e) {
    console.warn("fetchProgressFromCloud failed:", e);
    return {};
  }
}

// ---------- Merge local → cloud (used after sign-in/link) ----------

export async function mergeLocalToCloud() {
  const u = auth.currentUser;
  if (!u) return;

  // Local
  let localAttempts = [];
  let localProgress = {};
  try {
    localAttempts = JSON.parse(localStorage.getItem("attemptHistory") || "[]");
  } catch {}
  try {
    localProgress = JSON.parse(localStorage.getItem("progress") || "{}");
  } catch {}

  // Cloud (current)
  const cloudAttempts = await fetchAttemptsFromCloud();
  const cloudProgress = await fetchProgressFromCloud();

  // Attempts: push any local attempts that aren't in cloud
  const cloudIds = new Set(cloudAttempts.map((a) => a.id));
  const batch = writeBatch(db);
  let didWriteAnyAttempt = false;
  for (const a of localAttempts) {
    if (!a?.id) continue;
    if (!cloudIds.has(a.id)) {
      const ref = doc(db, "users", u.uid, "attempts", a.id);
      batch.set(ref, { ...a, updatedAt: serverTimestamp(), createdAt: serverTimestamp() }, { merge: true });
      didWriteAnyAttempt = true;
    }
  }
  if (didWriteAnyAttempt) {
    await batch.commit();
  }

  // Progress: keep the higher score per subject (simple heuristic)
  const mergedProgress = { ...cloudProgress };
  for (const [subj, score] of Object.entries(localProgress || {})) {
    const cloudScore = mergedProgress[subj] ?? 0;
    mergedProgress[subj] = Math.max(Number(cloudScore) || 0, Number(score) || 0);
  }
  await saveProgressToCloud(mergedProgress);
}

// ---------- Realtime: cloud → local (keeps devices in sync) ----------

let _unsubAttempts = null;
let _unsubProgress = null;

export function subscribeRealtimeCloudToLocal() {
  const u = auth.currentUser;
  if (!u) return () => {};

  // Clean old
  if (_unsubAttempts) _unsubAttempts();
  if (_unsubProgress) _unsubProgress();

  // Attempts listener
  _unsubAttempts = onSnapshot(
    collection(db, "users", u.uid, "attempts"),
    (snap) => {
      const all = [];
      snap.forEach((d) => all.push({ id: d.id, ...d.data() }));
      // Sort newest first by timestamp
      all.sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
      try {
        localStorage.setItem("attemptHistory", JSON.stringify(all));
      } catch {}
      // notify UI
      window.dispatchEvent(new Event("attemptHistoryUpdated"));
    },
    (err) => console.warn("attempts onSnapshot error:", err)
  );

  // Progress listener
  const progRef = doc(db, "users", u.uid, "meta", "progress");
  _unsubProgress = onSnapshot(
    progRef,
    (snap) => {
      const prog = snap.exists() ? snap.data().progress || {} : {};
      try {
        localStorage.setItem("progress", JSON.stringify(prog));
      } catch {}
      window.dispatchEvent(new Event("cloudProgressUpdated"));
    },
    (err) => console.warn("progress onSnapshot error:", err)
  );

  return () => {
    if (_unsubAttempts) _unsubAttempts();
    if (_unsubProgress) _unsubProgress();
    _unsubAttempts = _unsubProgress = null;
  };
}
