import React, { useEffect, useMemo, useState } from "react";

/** Distinct UI:
 * - Gradient hero header
 * - Podium cards for Top 3 (🥇 🥈 🥉)
 * - Compact list for 4th+
 * - Current user highlighted
 * - Subject + timeframe filters
 * - No backend (reads localStorage)
 */

// Timeframe presets
const TIMEFRAMES = [
  { label: "All-time", value: "ALL_TIME" },
  { label: "Last 7 days", value: "LAST_7_DAYS" },
  { label: "Last 24 hours", value: "LAST_24_HOURS" },
];

// ✅ Default subjects shown even if no attempts exist yet
const DEFAULT_SUBJECTS = [
  "Mathematics",
  "English",
  "Physics",
  "Chemistry",
  "Biology",
  "Government",
  "Economics",
  "Literature",
  "Commerce",
  "Geography",
  "CRS",
  "Accounting",
];

export default function Leaderboard() {
  const [timeframe, setTimeframe] = useState("ALL_TIME");
  const [subject, setSubject] = useState("All Subjects");
  const [rows, setRows] = useState([]);

  const currentUser = useMemo(() => {
    try {
      return JSON.parse(localStorage.getItem("smartTutorUser")) || {};
    } catch {
      return {};
    }
  }, []);

  const allAttempts = useMemo(() => readAttemptsFromStorage(), []);

  // ✅ merge default subjects with discovered ones
  const subjects = useMemo(() => {
    const discovered = new Set(allAttempts.map((a) => a.subject).filter(Boolean));
    const merged = new Set([...DEFAULT_SUBJECTS, ...discovered]);
    return ["All Subjects", ...Array.from(merged).sort()];
  }, [allAttempts]);

  useEffect(() => {
    const filtered = filterAndSort(allAttempts, { timeframe, subject }).slice(
      0,
      100
    );
    setRows(filtered);
  }, [allAttempts, timeframe, subject]);

  const top3 = rows.slice(0, 3);
  const rest = rows.slice(3);

  // ---- DEV helper: seed demo data if empty ----
  const addSampleScores = () => {
    const key = "smarttutor_scores";
    const now = Date.now();
    const demo = [
      {
        id: now + 1,
        subject: "Mathematics",
        percentage: 88,
        total: 50,
        correct: 44,
        createdAt: new Date(now - 3 * 60 * 60 * 1000).toISOString(),
        displayName: "Ada Obi",
      },
      {
        id: now + 2,
        subject: "Mathematics",
        percentage: 92,
        total: 50,
        correct: 46,
        createdAt: new Date(now - 2 * 24 * 60 * 60 * 1000).toISOString(),
        displayName: "Tunde",
      },
      {
        id: now + 3,
        subject: "English",
        percentage: 77,
        total: 60,
        correct: 46,
        createdAt: new Date(now - 5 * 24 * 60 * 60 * 1000).toISOString(),
        displayName: "You",
      },
      {
        id: now + 4,
        subject: "Chemistry",
        percentage: 65,
        total: 40,
        correct: 26,
        createdAt: new Date(now - 9 * 60 * 60 * 1000).toISOString(),
        displayName: "Hauwa",
      },
    ];
    const prev = JSON.parse(localStorage.getItem(key) || "[]");
    localStorage.setItem(key, JSON.stringify([...prev, ...demo]));
    window.location.reload();
  };

  return (
    <div className="min-h-full">
      {/* HERO */}
      <div className="bg-gradient-to-r from-indigo-600 via-blue-600 to-sky-500 text-white">
        <div className="px-4 md:px-8 py-6 md:py-8">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
            <div>
              <h1 className="text-2xl md:text-3xl font-bold tracking-tight">
                🏆 Leaderboard
              </h1>
              <p className="opacity-90 mt-1">
                Celebrate the top performers and chase your next personal best.
              </p>
            </div>
            <div className="flex gap-2">
              <select
                className="bg-white/15 backdrop-blur border border-white/20 rounded-lg px-3 py-2 text-white"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
              >
                {subjects.map((s) => (
                  <option className="text-black" key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
              <select
                className="bg-white/15 backdrop-blur border border-white/20 rounded-lg px-3 py-2 text-white"
                value={timeframe}
                onChange={(e) => setTimeframe(e.target.value)}
              >
                {TIMEFRAMES.map((t) => (
                  <option className="text-black" key={t.value} value={t.value}>
                    {t.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>
      </div>

      {/* CONTENT */}
      <div className="px-4 md:px-8 py-6">
        {/* Empty state */}
        {rows.length === 0 && (
          <div className="rounded-xl border border-dashed p-8 text-center">
            <div className="text-2xl">😴</div>
            <p className="mt-2 font-semibold">No scores yet</p>
            <p className="text-sm text-gray-600">
              Take a quiz to claim the first spot on the board.
            </p>

            {/* Dev helper to confirm UI quickly */}
            <button
              onClick={addSampleScores}
              className="mt-4 inline-flex items-center gap-2 px-4 py-2 rounded-lg border bg-white hover:bg-gray-50 text-gray-800"
              title="Temporarily seed some demo rows to test layout"
            >
              Add sample scores
            </button>
          </div>
        )}

        {/* Podium */}
        {rows.length > 0 && (
          <>
            <h2 className="text-lg font-semibold mb-3">Top performers</h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {top3.map((r, i) => (
                <PodiumCard
                  key={r.id || i}
                  rank={i + 1}
                  record={r}
                  isCurrent={isSameUser(currentUser, r)}
                />
              ))}
              {/* Fill to 3 columns visually if fewer than 3 */}
              {top3.length < 3 &&
                Array.from({ length: 3 - top3.length }).map((_, j) => (
                  <div
                    key={`ghost-${j}`}
                    className="rounded-2xl border border-gray-200 dark:border-gray-700 p-6 opacity-50"
                  >
                    <div className="text-sm text-gray-500">Slot available</div>
                    <div className="text-xl font-semibold mt-1">—</div>
                  </div>
                ))}
            </div>
          </>
        )}

        {/* Rest of the board */}
        {rest.length > 0 && (
          <>
            <h3 className="text-lg font-semibold mt-8 mb-3">The chase pack</h3>
            <div className="rounded-xl border overflow-hidden">
              <table className="w-full">
                <thead className="bg-gray-50 text-left text-sm">
                  <tr>
                    <th className="px-4 py-3">#</th>
                    <th className="px-4 py-3">Student</th>
                    <th className="px-4 py-3">Subject</th>
                    <th className="px-4 py-3">Score</th>
                    <th className="px-4 py-3">%</th>
                    <th className="px-4 py-3">When</th>
                  </tr>
                </thead>
                <tbody>
                  {rest.map((r, idx) => {
                    const rank = idx + 4; // since rest starts at 4th
                    const highlight = isSameUser(currentUser, r);
                    return (
                      <tr
                        key={r.id || idx}
                        className={
                          "text-sm " +
                          (highlight
                            ? "bg-blue-50 dark:bg-blue-950/30"
                            : idx % 2
                            ? "bg-white"
                            : "bg-gray-50/50")
                        }
                      >
                        <td className="px-4 py-3 font-medium">{rank}</td>
                        <td className="px-4 py-3">
                          <RowUser displayName={r.displayName} />
                        </td>
                        <td className="px-4 py-3">{r.subject || "—"}</td>
                        <td className="px-4 py-3">
                          {safeInt(r.correct)}/{safeInt(r.total)}
                        </td>
                        <td className="px-4 py-3 font-semibold">
                          {safePercent(r.percentage)}%
                        </td>
                        <td className="px-4 py-3">{fmtDate(r.createdAt)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

/* ----------------- Components ----------------- */

function PodiumCard({ rank, record, isCurrent }) {
  const medal = rank === 1 ? "🥇" : rank === 2 ? "🥈" : "🥉";
  const ring =
    rank === 1
      ? "ring-4 ring-yellow-400/60"
      : rank === 2
      ? "ring-4 ring-gray-300/60"
      : "ring-4 ring-amber-800/50";
  return (
    <div
      className={`rounded-2xl border border-gray-200 dark:border-gray-700 p-6 relative ${
        isCurrent ? "bg-blue-50 dark:bg-blue-950/30" : "bg-white dark:bg-gray-900"
      }`}
    >
      <div className="absolute right-4 top-4 text-2xl">{medal}</div>
      <div className="flex items-center gap-4">
        <Avatar name={record.displayName} className={ring} />
        <div>
          <div className="text-sm text-gray-500">Rank {rank}</div>
          <div className="text-xl font-semibold leading-tight">
            {record.displayName || "Anonymous"}
          </div>
          <div className="text-sm text-gray-600">
            {record.subject || "—"} • {safePercent(record.percentage)}%
          </div>
        </div>
      </div>
      <div className="mt-4 text-sm text-gray-600">
        Score: <b>{safeInt(record.correct)}/{safeInt(record.total)}</b> •{" "}
        <span className="opacity-80">{fmtDate(record.createdAt)}</span>
      </div>
    </div>
  );
}

function Avatar({ name = "?" , className = "" }) {
  const initials = getInitials(name);
  return (
    <div
      className={`w-12 h-12 rounded-full flex items-center justify-center bg-gradient-to-br from-indigo-500 to-sky-500 text-white font-bold ${className}`}
    >
      {initials}
    </div>
  );
}

function RowUser({ displayName }) {
  return (
    <div className="flex items-center gap-2">
      <Avatar name={displayName} />
      <span className="font-medium">{displayName || "Anonymous"}</span>
    </div>
  );
}

/* ----------------- Helpers ----------------- */

function readAttemptsFromStorage() {
  try {
    const a = JSON.parse(localStorage.getItem("smarttutor_scores") || "[]");
    const b = JSON.parse(localStorage.getItem("st_local_scores") || "[]");
    const merged = [...a, ...b];
    return merged.map((r) => normalizeAttempt(r)).filter(Boolean);
  } catch {
    return [];
  }
}

function normalizeAttempt(r) {
  try {
    const total = safeInt(r.total, 0) || safeInt(r.questionsCount, 0) || 0;
    const correct = safeInt(r.correct, 0);
    const pct = Number.isFinite(r.percentage)
      ? r.percentage
      : total > 0
      ? (correct / total) * 100
      : Number.isFinite(r.scorePercent)
      ? r.scorePercent
      : 0;
    return {
      id: r.id || String(Date.now() + Math.random()),
      displayName: r.displayName || r.name || "Anonymous",
      subject: r.subject || r.selectedSubject || "—",
      total,
      correct,
      percentage: pct,
      createdAt: normalizeDate(r.createdAt) || new Date(),
      userId: r.userId,
    };
  } catch {
    return null;
  }
}

function filterAndSort(list, { timeframe, subject }) {
  let start = null;
  const now = Date.now();
  if (timeframe === "LAST_7_DAYS") start = now - 7 * 24 * 60 * 60 * 1000;
  if (timeframe === "LAST_24_HOURS") start = now - 24 * 60 * 60 * 1000;

  const filtered = list.filter((r) => {
    const okSubject = subject === "All Subjects" || r.subject === subject;
    const okTime = !start || (r.createdAt && r.createdAt.getTime() >= start);
    return okSubject && okTime;
  });

  return filtered.sort((a, b) => {
    const p = safePercent(b.percentage) - safePercent(a.percentage);
    if (p !== 0) return p;
    return (b.createdAt?.getTime?.() || 0) - (a.createdAt?.getTime?.() || 0);
  });
}

function normalizeDate(val) {
  try {
    if (!val) return null;
    if (val instanceof Date) return val;
    const d = new Date(val);
    return isNaN(d.getTime()) ? null : d;
  } catch {
    return null;
  }
}

function safeInt(n, d = 0) {
  const x = parseInt(n, 10);
  return Number.isFinite(x) ? x : d;
}

function safePercent(p) {
  const n = Number(p);
  return Number.isFinite(n) ? Math.round(n) : 0;
}

function fmtDate(d) {
  if (!d) return "—";
  try {
    return d instanceof Date ? d.toLocaleString() : new Date(d).toLocaleString();
  } catch {
    return "—";
  }
}

function getInitials(name) {
  const parts = String(name || "")
    .trim()
    .split(/\s+/)
    .slice(0, 2);
  if (!parts.length) return "?";
  return parts.map(p => p[0]?.toUpperCase() || "").join("");
}

function isSameUser(currentUser, record) {
  // If later you save userId on attempts, prefer that.
  const cu = (currentUser?.name || currentUser?.email || "").toLowerCase();
  const rn = (record?.displayName || "").toLowerCase();
  if (cu && rn && cu === rn) return true;
  return false;
}
