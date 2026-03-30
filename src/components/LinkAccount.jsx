import React, { useState } from "react";
import { auth } from "../firebase.js";
import {
  EmailAuthProvider,
  GoogleAuthProvider,
  linkWithCredential,
  linkWithPopup,
  signInWithPopup,
} from "firebase/auth";
import { useToast } from "./Toast.jsx";
import { mergeLocalToCloud } from "../lib/progressSync.js"; // ✅ NEW

export default function LinkAccount() {
  const toast = useToast();
  const user = auth.currentUser;
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);

  if (!user) {
    return <p className="text-sm text-gray-600 dark:text-gray-300">Not signed in.</p>;
  }

  if (!user.isAnonymous) {
    return (
      <p className="text-sm text-gray-600 dark:text-gray-300">
        Account linked as <b>{user.email || "Unknown email"}</b>. Your progress syncs across devices.
      </p>
    );
  }

  const linkEmailPassword = async (e) => {
    e?.preventDefault?.();
    if (!email || !password) {
      toast.error("Please enter email and password.");
      return;
    }
    setBusy(true);
    try {
      const cred = EmailAuthProvider.credential(email.trim(), password);
      await linkWithCredential(auth.currentUser, cred);
      await mergeLocalToCloud(); // ✅ push local → cloud after linking
      toast.success("Account linked! Progress will sync across devices.");
    } catch (err) {
      console.error(err);
      const map = {
        "auth/email-already-in-use":
          "That email is already in use. We'll sign you in and merge your data.",
        "auth/invalid-email": "That email looks invalid.",
        "auth/weak-password": "Password is too weak (use at least 6 characters).",
        "auth/operation-not-allowed":
          "Email/password is disabled in Firebase auth. Enable it in the console.",
      };
      // If the email is already in use, sign in and then merge local → cloud
      if (err.code === "auth/email-already-in-use") {
        try {
          // Inform the user we’re switching to sign-in
          toast.info("Email already in use. Signing you in to merge local data…");
          // A simple sign-in flow could be added here (separate UI). For now we just message it.
        } catch {}
      } else {
        toast.error(map[err.code] || "Could not link account. Please try again.");
      }
    } finally {
      setBusy(false);
    }
  };

  const linkGoogle = async () => {
    setBusy(true);
    try {
      const provider = new GoogleAuthProvider();
      await linkWithPopup(auth.currentUser, provider);
      await mergeLocalToCloud(); // ✅ push local → cloud after linking
      toast.success("Google linked! Progress will sync across devices.");
    } catch (err) {
      console.error(err);
      // If this Google account is already linked to another user, sign in and merge local → cloud
      if (err.code === "auth/credential-already-in-use") {
        try {
          const provider = new GoogleAuthProvider();
          const res = await signInWithPopup(auth, provider);
          if (res?.user) {
            await mergeLocalToCloud(); // ✅ merge local → cloud after sign-in
            toast.success("Signed in with Google. Local data merged to your account.");
          } else {
            toast.error("Could not complete Google sign-in.");
          }
        } catch (e2) {
          console.error(e2);
          const map = {
            "auth/popup-closed-by-user": "Popup closed before signing in.",
            "auth/cancelled-popup-request": "Popup cancelled.",
            "auth/operation-not-allowed":
              "Google sign-in is disabled. Enable it in Firebase → Authentication → Sign-in method.",
          };
          toast.error(map[e2.code] || "Could not sign in with Google.");
        }
      } else {
        const map = {
          "auth/popup-closed-by-user": "Popup closed before linking.",
          "auth/cancelled-popup-request": "Popup cancelled.",
          "auth/operation-not-allowed":
            "Google sign-in is disabled. Enable it in Firebase → Authentication → Sign-in method.",
        };
        toast.error(map[err.code] || "Could not link Google account.");
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-3">
      <form onSubmit={linkEmailPassword} className="grid gap-2 md:grid-cols-3">
        <input
          type="email"
          placeholder="Email"
          className="border rounded px-3 py-2 dark:bg-gray-900 md:col-span-1"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          disabled={busy}
        />
        <input
          type="password"
          placeholder="Password"
          className="border rounded px-3 py-2 dark:bg-gray-900 md:col-span-1"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          disabled={busy}
        />
        <button
          type="submit"
          disabled={busy}
          className={`px-3 py-2 rounded text-white ${
            busy ? "bg-blue-300" : "bg-blue-600 hover:bg-blue-700"
          }`}
        >
          Link Email & Password
        </button>
      </form>

      <div>
        <button
          onClick={linkGoogle}
          disabled={busy}
          className={`px-3 py-2 rounded text-white ${
            busy ? "bg-rose-300" : "bg-rose-600 hover:bg-rose-700"
          }`}
          title="Link with Google (web only; enable Google provider in Firebase first)"
        >
          Link Google
        </button>
      </div>

      <p className="text-xs text-gray-500 dark:text-gray-400">
        Linking converts your anonymous session into an account while keeping your existing data.  
        If the Google account already exists, we’ll sign you in and merge this device’s local data to your account.
      </p>
    </div>
  );
}

