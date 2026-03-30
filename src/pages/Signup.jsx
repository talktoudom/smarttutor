// src/pages/Signup.jsx
import React, { useEffect, useState, useRef } from "react";
import { saveProfileToCloud, loadProfileFromCloud } from "../lib/profileSync.js";
import { auth } from "../firebase.js";
import { onAuthStateChanged } from "firebase/auth";
import { useToast } from "../components/Toast.jsx";
import { readPartnerCookie } from "../lib/partnerRef"; // 👈 new

// Map plans to monthly Naira prices (used only if we intercept the click)
const PLAN_PRICES = { student: 2000, parent: 3000, school: 20000 };

export default function Signup({ selectedRole }) {
  const toast = useToast();
  const [name, setName] = useState("");
  const [role, setRole] = useState(selectedRole || "");
  const [examType, setExamType] = useState("WAEC");
  const [busy, setBusy] = useState(false);

  // 🔸 Container used for delegated click handling (so we don’t touch your buttons)
  const payAreaRef = useRef(null);

  // Prefill from localStorage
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

  // If user is signed in and has a cloud profile, prefer cloud values
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (u) => {
      if (!u) return;
      try {
        const cloud = await loadProfileFromCloud();
        if (cloud && (cloud.name || cloud.role || cloud.examType)) {
          setName(cloud.name || "");
          setRole(cloud.role || role || "");
          setExamType(cloud.examType || examType || "WAEC");
          localStorage.setItem(
            "smartTutorUser",
            JSON.stringify({
              name: cloud.name || "",
              role: cloud.role || "",
              examType: cloud.examType || "WAEC",
            })
          );
        }
      } catch {}
    });
    return () => unsub();
  }, []); // eslint-disable-line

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
      await saveProfileToCloud(profile);
      toast.success("Profile saved.");
    } catch {
      toast.error("Could not save profile.");
    } finally {
      setBusy(false);
    }
  };

  // ---- 👇 Runtime shim: intercept Paystack links *only if* inline script is present ----
  useEffect(() => {
    const root = payAreaRef.current || document;

    // Heuristic to guess plan from the clicked element (text/price); falls back to saved role
    function inferPlanFromNode(node) {
      const txt = (node?.textContent || "").toLowerCase();
      if (txt.includes("parent") || txt.includes("₦3,000") || /\b3000\b/.test(txt)) return "parent";
      if (txt.includes("school") || txt.includes("₦20,000") || /\b20000\b/.test(txt)) return "school";
      if (txt.includes("student") || txt.includes("₦2,000") || /\b2000\b/.test(txt)) return "student";
      // fallback to profile role
      try {
        const saved = JSON.parse(localStorage.getItem("smartTutorUser") || "null");
        if (saved?.role === "parent") return "parent";
        if (saved?.role === "teacher") return "school";
      } catch {}
      return "student";
    }

    function openInlineWithMetadata(plan) {
      // If Paystack inline isn’t loaded, don’t interfere—let the link work as-is.
      if (!window?.PaystackPop?.setup) return false;

      const amount = PLAN_PRICES[plan] || PLAN_PRICES.student;
      const email =
        auth?.currentUser?.email ||
        JSON.parse(localStorage.getItem("smartTutorUser") || "null")?.email ||
        "guest@smarttutor.ng";
      const userId = auth?.currentUser?.uid || "anon";
      const partnerCode = readPartnerCookie() || null;

      const handler = window.PaystackPop.setup({
        key: import.meta.env.VITE_PAYSTACK_PK, // ensure this exists in .env
        email,
        amount: Math.round(amount * 100),
        metadata: { userId, plan, isRenewal: false, partnerCode },
        callback: (resp) => {
          // optional: verify on your server
          console.log("Paystack success:", resp);
        },
        onClose: () => {},
      });
      handler.openIframe();
      return true;
    }

    function onClick(e) {
      // Only care about actual anchor clicks
      const a = e.target.closest("a");
      if (!a) return;

      const href = a.getAttribute("href") || "";
      // Match common Paystack/Flutterwave payment link patterns
      const isPayLink = /^(https?:)?\/\/([^/]*paystack\.com|checkout\.paystack\.com|flutterwave\.com)\/pay\//i.test(
        href
      );
      if (!isPayLink) return;

      // Try to replace with inline flow that adds our partner metadata.
      const plan = inferPlanFromNode(a);
      const handled = openInlineWithMetadata(plan);
      if (handled) {
        // We successfully opened the inline with metadata — cancel default navigation.
        e.preventDefault();
        e.stopPropagation();
      }
      // else: inline not available; allow your original link to proceed untouched.
    }

    // Use capture so we intercept before the default navigation
    root.addEventListener("click", onClick, { capture: true });
    return () => root.removeEventListener("click", onClick, { capture: true });
  }, []);

  return (
    <div
      ref={payAreaRef} // 👈 allows us to intercept clicks inside this page only
      className="max-w-md mx-auto mt-10 bg-white dark:bg-gray-800 p-6 rounded shadow"
    >
      <h2 className="text-2xl font-bold mb-4">Complete your profile</h2>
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

        <button
          type="submit"
          disabled={busy}
          className={`w-full px-4 py-2 rounded text-white ${
            busy ? "bg-emerald-300" : "bg-emerald-600 hover:bg-emerald-700"
          }`}
        >
          Save profile
        </button>
      </form>
      <p className="text-xs text-gray-500 dark:text-gray-400 mt-3">
        Your profile is stored on this device and in the cloud (if signed in).
      </p>

      {/* Your existing Paystack links/buttons can remain exactly as they are below */}
      {/* <a href="https://paystack.com/pay/your-student-link">Pay ₦2000 (Student)</a> */}
      {/* <a href="https://paystack.com/pay/your-parent-link">Pay ₦3000 (Parent)</a> */}
      {/* <a href="https://paystack.com/pay/your-school-link">Pay ₦20000 (School)</a> */}
    </div>
  );
}
