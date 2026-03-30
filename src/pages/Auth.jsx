import React, { useEffect, useState } from "react";
import { auth } from "../firebase.js";
import {
  EmailAuthProvider,
  GoogleAuthProvider,
  linkWithCredential,
  linkWithPopup,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signInWithPopup,
  sendPasswordResetEmail,
  onAuthStateChanged,
} from "firebase/auth";
import { useToast } from "../components/Toast.jsx";
import { mergeLocalToCloud } from "../lib/progressSync.js";

export default function Auth({ setActivePage }) {
  const toast = useToast();
  const [mode, setMode] = useState("signin"); // 'signin' | 'signup' | 'forgot'
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [isAnon, setIsAnon] = useState(true);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => {
      if (u) {
        setIsAnon(!!u.isAnonymous);
        if (!u.isAnonymous) {
          // Already signed in → go to Dashboard (profile/role still handled by Signup page)
          setActivePage?.("Dashboard");
        }
      }
    });
    return () => unsub();
  }, [setActivePage]);

  const onGoogle = async () => {
    setBusy(true);
    try {
      const provider = new GoogleAuthProvider();
      if (isAnon) {
        await linkWithPopup(auth.currentUser, provider); // link to preserve anon data
        await mergeLocalToCloud();
        toast.success("Google linked! You’re signed in.");
      } else {
        await signInWithPopup(auth, provider);
        await mergeLocalToCloud(); // merge local → cloud on this device
        toast.success("Signed in with Google.");
      }
      setActivePage?.("Dashboard");
    } catch (err) {
      if (err.code === "auth/credential-already-in-use") {
        try {
          const provider = new GoogleAuthProvider();
          await signInWithPopup(auth, provider);
          await mergeLocalToCloud();
          toast.success("Signed in. Local data merged to your account.");
          setActivePage?.("Dashboard");
          return;
        } catch {
          toast.error("Could not complete Google sign-in.");
        }
      } else if (err.code !== "auth/popup-closed-by-user") {
        toast.error("Google sign-in failed.");
      }
    } finally {
      setBusy(false);
    }
  };

  const onSubmit = async (e) => {
    e.preventDefault();
    if (!email || !password) {
      toast.error("Enter email and password");
      return;
    }
    setBusy(true);
    try {
      if (mode === "signup") {
        if (isAnon) {
          const cred = EmailAuthProvider.credential(email.trim(), password);
          await linkWithCredential(auth.currentUser, cred);
          await mergeLocalToCloud();
          toast.success("Account created and linked!");
        } else {
          await createUserWithEmailAndPassword(auth, email.trim(), password);
          await mergeLocalToCloud();
          toast.success("Account created!");
        }
      } else {
        await signInWithEmailAndPassword(auth, email.trim(), password);
        await mergeLocalToCloud();
        toast.success("Signed in!");
      }
      setActivePage?.("Dashboard");
    } catch (err) {
      const map = {
        "auth/email-already-in-use": "Email already in use. Try signing in.",
        "auth/invalid-email": "Invalid email address.",
        "auth/wrong-password": "Incorrect password.",
        "auth/user-not-found": "No account with that email.",
        "auth/weak-password": "Password too weak (min 6 characters).",
        "auth/operation-not-allowed": "Email/password sign-in is disabled in Firebase.",
      };
      toast.error(map[err.code] || "Authentication failed.");
    } finally {
      setBusy(false);
    }
  };

  const onReset = async (e) => {
    e.preventDefault();
    if (!email) {
      toast.error("Enter your email to reset password.");
      return;
    }
    setBusy(true);
    try {
      await sendPasswordResetEmail(auth, email.trim());
      toast.success("Password reset email sent.");
      setMode("signin");
    } catch {
      toast.error("Could not send password reset email.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="max-w-md mx-auto mt-12 bg-white dark:bg-gray-800 p-6 rounded shadow space-y-4">
      <h2 className="text-2xl font-bold">
        {mode === "signup" ? "Create your account" : mode === "forgot" ? "Reset password" : "Sign in"}
      </h2>

      {isAnon && (
        <p className="text-sm text-gray-600 dark:text-gray-300">
          You’re in an anonymous session. Linking or signing in will keep your current progress.
        </p>
      )}

      {mode !== "forgot" && (
        <button
          onClick={onGoogle}
          disabled={busy}
          className={`w-full px-4 py-2 rounded text-white ${busy ? "bg-rose-300" : "bg-rose-600 hover:bg-rose-700"}`}
        >
          Continue with Google
        </button>
      )}

      <form onSubmit={mode === "forgot" ? onReset : onSubmit} className="space-y-3">
        <input
          type="email"
          placeholder="Email"
          className="w-full border rounded px-3 py-2 dark:bg-gray-900"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          disabled={busy}
        />
        {mode !== "forgot" && (
          <input
            type="password"
            placeholder="Password"
            className="w-full border rounded px-3 py-2 dark:bg-gray-900"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            disabled={busy}
          />
        )}

        {mode === "forgot" ? (
          <button
            type="submit"
            disabled={busy}
            className={`w-full px-4 py-2 rounded text-white ${busy ? "bg-blue-300" : "bg-blue-600 hover:bg-blue-700"}`}
          >
            Send reset link
          </button>
        ) : (
          <button
            type="submit"
            disabled={busy}
            className={`w-full px-4 py-2 rounded text-white ${busy ? "bg-blue-300" : "bg-blue-600 hover:bg-blue-700"}`}
          >
            {mode === "signup" ? "Create account" : "Sign in"}
          </button>
        )}
      </form>

      <div className="text-sm flex justify-between">
        {mode === "signin" && (
          <>
            <button className="underline" onClick={() => setMode("signup")}>Create account</button>
            <button className="underline" onClick={() => setMode("forgot")}>Forgot password?</button>
          </>
        )}
        {mode === "signup" && (
          <>
            <button className="underline" onClick={() => setMode("signin")}>Have an account? Sign in</button>
            <span />
          </>
        )}
        {mode === "forgot" && (
          <>
            <button className="underline" onClick={() => setMode("signin")}>Back to sign in</button>
            <span />
          </>
        )}
      </div>
    </div>
  );
}

