// src/App.jsx
import React, { useState, useEffect } from "react";
import Navbar from "./components/Navbar.jsx";
import Sidebar from "./components/Sidebar.jsx";

import Dashboard from "./pages/Dashboard.jsx";
import PastQuestions from "./pages/PastQuestions.jsx";
import StudyPlan from "./pages/StudyPlan.jsx";
import ProgressTracker from "./pages/ProgressTracker.jsx";
import AiTutor from "./pages/AiTutor.jsx";
import Pricing from "./pages/Pricing.jsx";
import Signup from "./pages/Signup.jsx";
import SubjectSelector from "./pages/SubjectSelector.jsx";
import QuizPage from "./pages/QuizPage.jsx";
import AttemptHistory from "./pages/AttemptHistory.jsx";
import ReviewAnswers from "./pages/ReviewAnswers.jsx";
import Settings from "./pages/Settings.jsx";
import Auth from "./pages/Auth.jsx";       // ✅ real auth page
import Profile from "./pages/Profile.jsx"; // ✅ profile page
import PaymentSuccess from "./pages/PaymentSuccess.jsx"; 
import ParentDashboard from "./pages/ParentDashboard.jsx";
import SchoolDashboard from "./pages/SchoolDashboard.jsx";
import Leaderboard from "./pages/Leaderboard.jsx"; // 🏆 Leaderboard page
import Reports from "./pages/Reports.jsx";         // 📊 Reports page
import Badges from "./pages/Badges.jsx";           // 🏅 Badges page

import { ToastProvider } from "./components/Toast.jsx";
import { ensureAnonAuth } from "./firebase.js";

import { loadProfileFromCloud, saveProfileToCloud } from "./lib/profileSync.js";
import { auth } from "./firebase.js";
import { onAuthStateChanged } from "firebase/auth";

import { subscribeRealtimeCloudToLocal, mergeLocalToCloud } from "./lib/progressSync.js";

import UXBoot from "./components/UXBoot.jsx";
import PageFade from "./components/PageFade.jsx";

// 🔹 ADDED: capture ?ref=CODE once on app mount (safe no-op if none)
import { setPartnerCookieFromUrl } from "./lib/partnerRef";

export default function App() {
  const [activePage, setActivePage] = useState("Dashboard");
  const [signupRole, setSignupRole] = useState(null);
  const [selectedSubject, setSelectedSubject] = useState(
    () => localStorage.getItem("selectedSubject") || null
  );

  // 🔹 ADDED: capture partner code from URL at startup
  useEffect(() => {
    setPartnerCookieFromUrl();
  }, []);

  // Ensure we always have an auth user (anonymous if not signed in)
  useEffect(() => {
    ensureAnonAuth();
  }, []);

  // Detect Paystack return path (success)
  useEffect(() => {
    if (window.location.pathname.startsWith("/payments/success")) {
      setActivePage("Payment Success");
    }
  }, []);

  // Update document title on route changes
  useEffect(() => {
    const appName = "SmartTutor";
    const pretty =
      activePage === "Quiz"
        ? "Take Quiz"
        : activePage === "Login"
        ? "Sign in"
        : activePage;
    document.title = pretty ? `${pretty} • ${appName}` : appName;
  }, [activePage]);

  // Profile + progress sync
  useEffect(() => {
    let stopRealtime = null;
    const unsub = onAuthStateChanged(auth, async (u) => {
      if (!u) {
        if (typeof stopRealtime === "function") {
          stopRealtime();
          stopRealtime = null;
        }
        return;
      }

      // Profile sync
      let localProfile = null;
      try {
        localProfile = JSON.parse(localStorage.getItem("smartTutorUser") || "null");
      } catch {}

      const cloudProfile = await loadProfileFromCloud();
      if (cloudProfile && (cloudProfile.name || cloudProfile.role || cloudProfile.examType)) {
        localStorage.setItem("smartTutorUser", JSON.stringify(cloudProfile));
      } else if (localProfile && (localProfile.name || localProfile.role || localProfile.examType)) {
        await saveProfileToCloud(localProfile);
      }

      // Realtime sync
      if (typeof stopRealtime === "function") stopRealtime();
      stopRealtime = subscribeRealtimeCloudToLocal();

      // One-time merge local → cloud
      await mergeLocalToCloud();
    });

    return () => {
      if (typeof stopRealtime === "function") stopRealtime();
      unsub();
    };
  }, []);

  const savedUser = JSON.parse(localStorage.getItem("smartTutorUser") || "null");

  // Guard: force Signup if no role
  useEffect(() => {
    const unguarded = new Set(["Login", "Pricing", "Payment Success", "Profile"]);
    if (savedUser && !savedUser.role && !unguarded.has(activePage)) {
      setActivePage("Signup");
      return;
    }
    if (activePage === "Signup" && savedUser?.role) {
      setActivePage("Dashboard");
    }
  }, [savedUser, activePage]);

  const renderPage = () => {
    switch (activePage) {
      case "Login":
        return <Auth setActivePage={setActivePage} />;
      case "Past Questions":
        return (
          <SubjectSelector
            setActivePage={setActivePage}
            setSelectedSubject={setSelectedSubject}
          />
        );
      case "Study Plan":
        return <StudyPlan />;
      case "Progress Tracker":
        return <ProgressTracker />;
      case "Leaderboard":
        return <Leaderboard />;
      case "Reports":
        return <Reports />;
      case "Badges":
        return <Badges />;
      case "AI Tutor":
        return <AiTutor />;
      case "Pricing":
        return (
          <Pricing
            setActivePage={(page, role) => {
              setSignupRole(role);
              setActivePage(page);
            }}
          />
        );
      case "Signup":
        return <Signup selectedRole={signupRole} />;
      case "Subject Selector":
        return (
          <SubjectSelector
            setActivePage={setActivePage}
            setSelectedSubject={setSelectedSubject}
          />
        );
      case "Quiz":
      case "Take Quiz":
        return <QuizPage subject={selectedSubject} setActivePage={setActivePage} />;
      case "Review Answers":
        return <ReviewAnswers setActivePage={setActivePage} />;
      case "Attempt History":
        return <AttemptHistory setActivePage={setActivePage} />;
      case "Settings":
        return <Settings />;
      case "Profile":
        return <Profile />;
      case "Payment Success":
        return <PaymentSuccess />;
      case "Parent Dashboard":
        return <ParentDashboard setActivePage={setActivePage} />;
      case "School Dashboard":
        return <SchoolDashboard setActivePage={setActivePage} />;
      default:
        return <Dashboard setActivePage={setActivePage} />;
    }
  };

  // Only hide nav/sidebar on Login
  const hideNavAndSidebar = activePage === "Login";

  return (
    <ToastProvider>
      <UXBoot />
      <div className="flex h-screen bg-gray-50 dark:bg-gray-900 text-gray-900 dark:text-gray-100">
        {!hideNavAndSidebar && (
          <Sidebar activePage={activePage} setActivePage={setActivePage} />
        )}
        <div className="flex-1 flex flex-col">
          {!hideNavAndSidebar && <Navbar setActivePage={setActivePage} />}
          <main id="app-main" className="p-6 flex-1 overflow-y-auto">
            <PageFade pageKey={activePage}>{renderPage()}</PageFade>
          </main>
        </div>
      </div>
    </ToastProvider>
  );
}




