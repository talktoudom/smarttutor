import React, { useEffect, useState } from "react";
import { auth } from "../firebase.js";
import { onAuthStateChanged } from "firebase/auth";
import { loadProfileFromCloud, saveProfileToCloud } from "../lib/profileSync.js";
import { useToast } from "../components/Toast.jsx";

export default function Profile() {
  const toast = useToast();
  const [email, setEmail] = useState("");
  const [uidTail, setUidTail] = useState("—");
  const [busy, setBusy] = useState(false);

  const [name, setName] = useState("");
  const [role, setRole] = useState("");
  const [examType, setExamType] = useState("WAEC");

  // Prefill from local first (fast)
  useEffect(() => {
    try {
      const raw = localStorage.getItem("smartTutorUser");
      if (raw) {
        const u = JSON.parse(raw);
        if (u?.name) setName(u.name);
        if (u?.role) setRole(u.role);
        if (u?.examType) setExamType(u.examType);
      }
    } catch {}
  }, []);

  // Load auth info + try cloud (source of truth when present)
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (u) => {
      if (!u) return;
      setEmail(u.email || "");
      setUidTail(u.uid ? u.uid.slice(-6) : "—");

      try {
        const cloud = await loadProfileFromCloud();
        if (cloud && (cloud.name || cloud.role || cloud.examType)) {
          setName(cloud.name || "");
          setRole(cloud.role || "");
          setExamType(cloud.examType || "WAEC");
          // hydrate local for consistency elsewhere
          localStorage.setItem("smartTutorUser", JSON.stringify(cloud));
        }
      } catch {}
    });
    return () => unsub();
  }, []);

  const save = async (e) => {
    e.preventDefault();
    if (!name || !role || !examType) {
      toast.error("Please fill your name, role and exam type.");
      return;
    }
    setBusy(true);
    const profile = { name, role, examType };
    try {
      localStorage.setItem("smartTutorUser", JSON.stringify(profile));
      await saveProfileToCloud(profile); // best-effort; no-op if anon
      toast.success("Profile saved.");
    } catch {
      toast.error("Could not save profile.");
    } finally {
      setBusy(false);
    }
  };

  const reloadFromCloud = async () => {
    setBusy(true);
    try {
      const cloud = await loadProfileFromCloud();
      if (cloud && (cloud.name || cloud.role || cloud.examType)) {
        setName(cloud.name || "");
        setRole(cloud.role || "");
        setExamType(cloud.examType || "WAEC");
        localStorage.setItem("smartTutorUser", JSON.stringify(cloud));
        toast.success("Loaded profile from cloud.");
      } else {
        toast.info("No profile found in cloud yet.");
      }
    } catch {
      toast.error("Failed to load profile from cloud.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="max-w-md mx-auto mt-6 bg-white dark:bg-gray-800 p-6 rounded shadow space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-bold">👤 Profile</h2>
        <span className="text-xs text-gray-500">
          UID tail: <code>{uidTail}</code>
        </span>
      </div>

      <p className="text-sm text-gray-600 dark:text-gray-300">
        {auth.currentUser?.isAnonymous
          ? "Anonymous session — link an account in Settings to sync profile."
          : `Signed in as ${email || "—"}`}
      </p>

      <form onSubmit={save} className="space-y-3">
        <div>
          <label className="block text-sm mb-1">Full name</label>
          <input
            className="w-full border rounded px-3 py-2 dark:bg-gray-900"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Ada Lovelace"
          />
        </div>

        <div>
          <label className="block text-sm mb-1">Role</label>
          <select
            className="w-full border rounded px-3 py-2 dark:bg-gray-900"
            value={role}
            onChange={(e) => setRole(e.target.value)}
          >
            <option value="">Select role</option>
            <option value="student">Student</option>
            <option value="parent">Parent</option>
            <option value="teacher">Teacher</option>
          </select>
        </div>

        <div>
          <label className="block text-sm mb-1">Exam type</label>
          <select
            className="w-full border rounded px-3 py-2 dark:bg-gray-900"
            value={examType}
            onChange={(e) => setExamType(e.target.value)}
          >
            <option value="WAEC">WAEC</option>
            <option value="NECO">NECO</option>
            <option value="JAMB">JAMB</option>
          </select>
        </div>

        <div className="flex gap-2">
          <button
            type="submit"
            disabled={busy}
            className={`px-4 py-2 rounded text-white ${
              busy ? "bg-emerald-300" : "bg-emerald-600 hover:bg-emerald-700"
            }`}
          >
            Save profile
          </button>
          <button
            type="button"
            onClick={reloadFromCloud}
            disabled={busy}
            className="px-4 py-2 rounded bg-gray-200 dark:bg-gray-700 hover:bg-gray-300"
            title="Load the latest profile from Firestore"
          >
            Use cloud version
          </button>
        </div>
      </form>

      <p className="text-xs text-gray-500 dark:text-gray-400">
        Your profile is kept locally for offline use and mirrored to the cloud when signed in.
      </p>
    </div>
  );
}
