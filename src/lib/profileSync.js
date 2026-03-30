// src/lib/profileSync.js
import { db, auth } from "../firebase.js";
import {
  doc,
  getDoc,
  setDoc,
  serverTimestamp,
  onSnapshot,
} from "firebase/firestore";

/**
 * Profile schema we support:
 * { name: string, role: "student"|"parent"|"teacher", examType: "WAEC"|"NECO"|"JAMB" }
 */

const ALLOWED_ROLES = ["student", "parent", "teacher"];
const ALLOWED_EXAMS = ["WAEC", "NECO", "JAMB"];

function sanitizeProfile(input = {}) {
  const out = {};
  if (typeof input.name === "string") {
    out.name = input.name.trim().slice(0, 100);
  } else if (input.name == null) {
    out.name = "";
  }

  if (typeof input.role === "string") {
    const r = input.role.trim().toLowerCase();
    out.role = ALLOWED_ROLES.includes(r) ? r : "";
  } else if (input.role == null) {
    out.role = "";
  }

  if (typeof input.examType === "string") {
    const e = input.examType.trim().toUpperCase();
    out.examType = ALLOWED_EXAMS.includes(e) ? e : "WAEC";
  } else if (input.examType == null) {
    out.examType = "WAEC";
  }

  return out;
}

function profileDocRef(uid) {
  return doc(db, "users", uid, "meta", "profile");
}

/**
 * Save/update the profile for the current user.
 * profile = { name, role, examType }
 */
export async function saveProfileToCloud(profile) {
  try {
    const user = auth.currentUser;
    if (!user) return; // not signed in — skip silently
    const ref = profileDocRef(user.uid);
    const clean = sanitizeProfile(profile);

    await setDoc(
      ref,
      {
        ...clean,
        updatedAt: serverTimestamp(),
        // createdAt is set once; merge keeps original on subsequent updates
        createdAt: serverTimestamp(),
      },
      { merge: true }
    );
  } catch (e) {
    console.warn("saveProfileToCloud failed:", e);
  }
}

/**
 * Load the profile for the current user.
 * Returns { name, role, examType } or null if none.
 */
export async function loadProfileFromCloud() {
  try {
    const user = auth.currentUser;
    if (!user) return null;
    const snap = await getDoc(profileDocRef(user.uid));
    if (!snap.exists()) return null;
    const data = snap.data() || {};
    return sanitizeProfile({
      name: data.name ?? "",
      role: data.role ?? "",
      examType: data.examType ?? "WAEC",
    });
  } catch (e) {
    console.warn("loadProfileFromCloud failed:", e);
    return null;
  }
}

/**
 * Subscribe to the profile doc and mirror changes into localStorage.
 * Dispatches a `profileUpdatedFromCloud` window event on updates.
 * Returns an unsubscribe function.
 */
export function subscribeProfileToLocal() {
  const user = auth.currentUser;
  if (!user) return () => {};

  const unsub = onSnapshot(
    profileDocRef(user.uid),
    (snap) => {
      if (!snap.exists()) return;
      const data = snap.data() || {};
      const clean = sanitizeProfile(data);
      try {
        localStorage.setItem("smartTutorUser", JSON.stringify(clean));
      } catch {}
      window.dispatchEvent(new Event("profileUpdatedFromCloud"));
    },
    (err) => {
      console.warn("profile onSnapshot error:", err);
    }
  );

  return unsub;
}

/**
 * Merge local and cloud profiles using this strategy:
 * - Prefer cloud values when present (source of truth).
 * - Fill missing cloud fields from local (if any).
 * - Write merged profile back to cloud and localStorage.
 * Returns merged profile.
 */
export async function mergeLocalAndCloudProfile() {
  const user = auth.currentUser;
  if (!user) return null;

  let local = null;
  try {
    local = JSON.parse(localStorage.getItem("smartTutorUser") || "null");
  } catch {}
  local = sanitizeProfile(local || {});

  const cloud = (await loadProfileFromCloud()) || { name: "", role: "", examType: "WAEC" };

  // Prefer cloud where set; otherwise fall back to local
  const merged = sanitizeProfile({
    name: cloud.name || local.name || "",
    role: cloud.role || local.role || "",
    examType: cloud.examType || local.examType || "WAEC",
  });

  // Persist back
  try {
    await saveProfileToCloud(merged);
  } catch {}
  try {
    localStorage.setItem("smartTutorUser", JSON.stringify(merged));
  } catch {}

  return merged;
}

/**
 * Ensure localStorage has the latest cloud profile (no merging, just hydrate).
 * Useful during app boot after auth.
 */
export async function hydrateLocalProfileFromCloud() {
  const cloud = await loadProfileFromCloud();
  if (!cloud) return null;
  try {
    localStorage.setItem("smartTutorUser", JSON.stringify(cloud));
  } catch {}
  return cloud;
}

