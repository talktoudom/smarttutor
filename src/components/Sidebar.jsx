import React from "react";

export default function Sidebar({ activePage, setActivePage }) {
  // Safe parse: never let JSON.parse crash the component
  let user = null;
  try {
    const raw = localStorage.getItem("smartTutorUser");
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === "object") user = parsed;
    }
  } catch {
    // optional: localStorage.removeItem("smartTutorUser");
  }

  const menuItems = [
    "Dashboard",
    "Past Questions",       // redirects to Subject Selector
    "Study Plan",
    "Progress Tracker",
    "AI Tutor",
    "Pricing",
    "Attempt History",
    "Review Answers",
    "Leaderboard",
    "Reports",
    "Badges",
    "Profile",
    "Settings",
  ];

  const handleClick = (item) => {
    if (item === "Past Questions") {
      setActivePage?.("Subject Selector");
    } else {
      setActivePage?.(item);
    }
  };

  const linkCls = (item) =>
    `w-full text-left px-4 py-2 rounded hover:bg-blue-100 dark:hover:bg-blue-700 ${
      activePage === item ? "bg-blue-200 dark:bg-blue-600 font-semibold" : ""
    }`;

  return (
    <aside className="w-64 h-screen bg-white dark:bg-gray-800 shadow-lg flex flex-col">
      {/* Sticky header */}
      <div className="p-4 border-b border-gray-200 dark:border-gray-700 sticky top-0 bg-white/95 dark:bg-gray-800/95 backdrop-blur z-10">
        <h2 className="text-xl font-bold">🎓 SmartTutor</h2>
        <p className="text-sm mt-1 text-gray-600 dark:text-gray-300">
          {user?.name || "Welcome"}
        </p>
        <p className="text-xs text-gray-500 dark:text-gray-400">
          {user?.role || "Student"}
        </p>
      </div>

      {/* Scrollable menu */}
      <nav className="flex-1 overflow-y-auto">
        <ul className="space-y-1 px-2 py-3">
          {menuItems.map((item) => (
            <li key={item}>
              <button onClick={() => handleClick(item)} className={linkCls(item)}>
                {item}
              </button>
            </li>
          ))}
        </ul>
      </nav>

      {/* Optional footer (sticks to bottom) */}
      {/* <div className="p-3 text-xs text-gray-500 dark:text-gray-400 border-t border-gray-200 dark:border-gray-700">
        v1.0.0
      </div> */}
    </aside>
  );
}

