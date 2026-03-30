import React, { useState } from "react";
import { auth } from "../firebase";
import { signInWithEmailAndPassword } from "https://www.gstatic.com/firebasejs/12.0.0/firebase-auth.js";

export default function Login({ setActivePage }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  const onSubmit = async (e) => {
    e.preventDefault();
    setErr(""); setBusy(true);
    try {
      const cred = await signInWithEmailAndPassword(auth, email, password);
      // minimal local cache (you can enrich later)
      const current = JSON.parse(localStorage.getItem("smartTutorUser")) || {};
      const merged = { ...current, email: cred.user.email };
      localStorage.setItem("smartTutorUser", JSON.stringify(merged));
      setActivePage("Dashboard");
    } catch (e2) {
      setErr(e2.message || "Login failed");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 dark:bg-gray-900">
      <form onSubmit={onSubmit} className="bg-white dark:bg-gray-800 p-6 rounded shadow w-full max-w-sm">
        <h1 className="text-2xl font-bold mb-4">Sign in</h1>
        {err && <p className="text-red-600 mb-3">{err}</p>}
        <label className="block mb-2">Email</label>
        <input className="border w-full p-2 mb-4" value={email} onChange={(e)=>setEmail(e.target.value)} type="email" required/>
        <label className="block mb-2">Password</label>
        <input className="border w-full p-2 mb-4" value={password} onChange={(e)=>setPassword(e.target.value)} type="password" required/>
        <button disabled={busy} className="bg-blue-600 text-white px-4 py-2 rounded w-full">
          {busy ? "Signing in..." : "Sign in"}
        </button>
        <button type="button" onClick={()=>setActivePage("Signup")} className="mt-3 w-full text-blue-600">
          Need an account? Sign up
        </button>
      </form>
    </div>
  );
}
