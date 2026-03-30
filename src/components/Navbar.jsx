import React, { useEffect, useState } from "react";
import ThemeToggle from "./ThemeToggle.jsx";
import DailyQuotaChip from "./DailyQuotaChip.jsx"; // ✅ NEW
import { auth, ensureAnonAuth } from "../firebase";
import { signOut, onAuthStateChanged } from "firebase/auth";

export default function Navbar({ setActivePage }) {
  const [authInfo, setAuthInfo] = useState({
    isAnon: true,
    email: null,
  });

  // Watch Firebase auth state so we can show the right buttons
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => {
      if (u) {
        setAuthInfo({
          isAnon: u.isAnonymous,
          email: u.email || null,
        });
      } else {
        setAuthInfo({ isAnon: true, email: null });
      }
    });
    return () => unsub();
  }, []);

  // Local profile (role/exam) for the header context
  const user = JSON.parse(localStorage.getItem("smartTutorUser") || "null") || {};
  const role =
    (user.role && user.role.charAt(0).toUpperCase() + user.role.slice(1)) ||
    "Student";
  const exam = user.examType?.toUpperCase?.() || user.exam || "WAEC";

  const goToAuth = () => setActivePage("Login");
  const goToProfile = () => setActivePage("Profile");
  const goHome = () => setActivePage("Dashboard");

  const logout = async () => {
    try {
      await signOut(auth);
    } catch {
      // ignore signOut errors
    }
    // Clear local profile so UI reflects anonymous mode correctly
    localStorage.removeItem("smartTutorUser");
    localStorage.removeItem("selectedSubject");
    // Immediately ensure an anonymous session so the app stays usable
    await ensureAnonAuth();
    // Keep UX smooth: go back to Dashboard in anon mode
    setActivePage("Dashboard");
  };

  return (
    <header className="bg-white dark:bg-gray-800 shadow px-4 py-3 flex justify-between items-center">
      <div className="flex items-center gap-3">
        <h1
          className="text-lg font-bold cursor-pointer"
          onClick={goHome}
          title="Go to Dashboard"
        >
          SmartTutor
        </h1>
        <span className="text-sm text-gray-600 dark:text-gray-300">
          ({role} • {exam})
        </span>
      </div>

      <div className="flex items-center gap-3">
        {/* Auth status chip */}
        <span
          className={`px-2 py-1 rounded text-xs font-medium ${
            authInfo.isAnon
              ? "bg-yellow-200 text-yellow-800"
              : "bg-green-200 text-green-800"
          }`}
          title={
            authInfo.isAnon
              ? "Anonymous session — link or sign in to sync progress"
              : `Signed in as ${authInfo.email}`
          }
        >
          {authInfo.isAnon ? "Anonymous" : authInfo.email || "Signed in"}
        </span>

        {/* Name + Edit Profile shortcut */}
        <div className="hidden md:flex items-center gap-2">
          {user.name && (
            <span className="text-gray-700 dark:text-gray-200">
              Hi, {user.name}
            </span>
          )}
          <button
            onClick={goToProfile}
            className="text-sm underline underline-offset-2 hover:opacity-80"
            title="Edit your name, role, and exam type"
          >
            Edit Profile
          </button>
        </div>

        {/* Daily free-quota indicator (hidden for Pro users) */}
        <DailyQuotaChip /> {/* ✅ NEW */}

        <ThemeToggle />

        {/* Conditional auth actions */}
        {authInfo.isAnon ? (
          <button
            onClick={goToAuth}
            className="px-3 py-2 rounded bg-blue-600 text-white hover:bg-blue-700"
            title="Sign in to sync your progress across devices"
          >
            Sign in / Create account
          </button>
        ) : (
          <button
            onClick={logout}
            className="px-3 py-2 rounded bg-red-600 text-white hover:bg-red-700"
            title="Sign out"
          >
            Sign out
          </button>
        )}
      </div>
    </header>
  );
}
