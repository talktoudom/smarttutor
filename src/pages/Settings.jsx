import React, { useState } from "react";
import { db, auth } from "../firebase.js";
import { collection, getDocs, deleteDoc, doc } from "firebase/firestore";
import { useToast } from "../components/Toast.jsx";
import LinkAccount from "../components/LinkAccount.jsx"; // ✅ linking UI
import { mergeLocalToCloud } from "../lib/progressSync.js"; // ✅ NEW: manual resync

export default function Settings() {
  const toast = useToast();
  const [busy, setBusy] = useState(false);

  const resetLocal = async () => {
    const ok = confirm(
      "This will clear local progress, attempt history, and last attempt on THIS device only. Continue?"
    );
    if (!ok) return;

    try {
      localStorage.removeItem("progress");
      localStorage.removeItem("attemptHistory");
      localStorage.removeItem("lastAttempt");
      // localStorage.removeItem("studyPlan"); // optional
      window.dispatchEvent(new Event("attemptHistoryUpdated"));
      toast.success("Local data reset.");
    } catch (e) {
      console.error(e);
      toast.error("Failed to reset local data.");
    }
  };

  const resetCloud = async () => {
    const user = auth.currentUser;
    if (!user) {
      toast.error("Not signed in. Anonymous auth is required for cloud reset.");
      return;
    }

    const ok = confirm(
      "This will delete your attempts and progress stored in the cloud for the current user. Continue?"
    );
    if (!ok) return;

    setBusy(true);
    try {
      // Delete all attempts
      const attemptsCol = collection(db, "users", user.uid, "attempts");
      const snap = await getDocs(attemptsCol);
      const deletions = [];
      snap.forEach((d) => deletions.push(deleteDoc(d.ref)));
      await Promise.all(deletions);

      // Delete progress meta doc
      const progressDoc = doc(db, "users", user.uid, "meta", "progress");
      await deleteDoc(progressDoc);

      toast.success("Cloud data reset.");
    } catch (e) {
      console.error(e);
      toast.error("Failed to reset cloud data.");
    } finally {
      setBusy(false);
    }
  };

  const resetAll = async () => {
    const ok = confirm("Full reset: local + cloud (for current user). Are you sure?");
    if (!ok) return;
    await resetLocal();
    await resetCloud();
  };

  const uidTail = auth.currentUser?.uid ? auth.currentUser.uid.slice(-6) : "—";

  const resync = async () => {
    try {
      setBusy(true);
      await mergeLocalToCloud();
      toast.success("Local data re-synced to cloud.");
    } catch (e) {
      console.error(e);
      toast.error("Re-sync failed.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6 max-w-2xl">
      <h2 className="text-2xl font-bold">⚙️ Settings</h2>

      {/* Account / Linking */}
      <div className="p-4 rounded border dark:border-gray-700 bg-white dark:bg-gray-800">
        <h3 className="text-lg font-semibold mb-2">Account</h3>
        <p className="text-sm text-gray-600 dark:text-gray-300 mb-3">
          Status: {auth.currentUser ? (auth.currentUser.isAnonymous ? "Anonymous session" : "Signed in") : "Not signed in"}
          {auth.currentUser && (
            <>
              {" "}• UID tail: <code>{uidTail}</code>
              {!auth.currentUser.isAnonymous && auth.currentUser.email ? (
                <> • Email: <b>{auth.currentUser.email}</b></>
              ) : null}
            </>
          )}
        </p>

        {/* If anonymous, show the link flow */}
        {auth.currentUser?.isAnonymous ? (
          <div>
            <p className="text-sm mb-2">
              Create an account to sync your progress across devices. You’ll keep all existing data.
            </p>
            <LinkAccount />
          </div>
        ) : (
          <div className="space-y-2">
            <p className="text-sm text-emerald-600">
              Your account is linked. Progress and attempts sync across devices.
            </p>
            {/* ✅ Manual Re-sync button (non-anonymous users) */}
            <button
              onClick={resync}
              className="px-3 py-2 rounded bg-gray-200 dark:bg-gray-700 hover:bg-gray-300"
              disabled={busy}
              title="Push this device's local data (progress & history) to your cloud account"
            >
              Re-sync Local → Cloud
            </button>
          </div>
        )}
      </div>

      {/* Data Reset */}
      <div className="p-4 rounded border dark:border-gray-700 bg-white dark:bg-gray-800">
        <h3 className="text-lg font-semibold mb-2">Data Reset</h3>
        <p className="text-sm text-gray-600 dark:text-gray-300 mb-3">
          Local reset affects this device only. Cloud reset affects your Firestore data for the current user.
        </p>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={resetLocal}
            className="px-3 py-2 rounded bg-gray-200 dark:bg-gray-700 hover:bg-gray-300"
            disabled={busy}
          >
            Reset Local
          </button>
          <button
            onClick={resetCloud}
            className="px-3 py-2 rounded bg-indigo-600 text-white hover:bg-indigo-700"
            disabled={busy}
            title="Deletes cloud attempts and progress for this user"
          >
            Reset Cloud
          </button>
          <button
            onClick={resetAll}
            className="px-3 py-2 rounded bg-red-600 text-white hover:bg-red-700"
            disabled={busy}
          >
            Reset All
          </button>
        </div>
        {busy && <p className="text-xs mt-2 text-gray-500">Working…</p>}
      </div>
    </div>
  );
}


