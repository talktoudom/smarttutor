import React, { useMemo } from "react";

export default function Dashboard({ setActivePage }) {
  // --- Helpers ---
  const fmt = (ts) => {
    try {
      const d = new Date(ts);
      return isNaN(d) ? "Unknown" : d.toLocaleString();
    } catch {
      return "Unknown";
    }
  };

  const fmtSeconds = (total = 0) => {
    const s = Math.max(0, Number(total) || 0);
    const m = Math.floor(s / 60).toString().padStart(2, "0");
    const ss = (s % 60).toString().padStart(2, "0");
    return `${m}:${ss}`;
  };

  // --- Local data sources ---
  const selectedSubject = localStorage.getItem("selectedSubject") || null;

  const history = useMemo(() => {
    try {
      const raw = localStorage.getItem("attemptHistory") || "[]";
      const arr = JSON.parse(raw);
      return Array.isArray(arr)
        ? [...arr].sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0))
        : [];
    } catch {
      return [];
    }
  }, []);

  const lastAttempt = history[0] || null;

  const studyPlan = useMemo(() => {
    try {
      const raw = localStorage.getItem("studyPlan");
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }, []);

  // --- Aggregates ---
  const bySubject = useMemo(() => {
    const map = new Map();
    for (const a of history) {
      const s = a.subject || "Unknown";
      if (!map.has(s)) map.set(s, { subject: s, n: 0, total: 0, best: 0, latest: a.score });
      const row = map.get(s);
      row.n += 1;
      row.total += a.score || 0;
      row.best = Math.max(row.best, a.score || 0);
    }
    return Array.from(map.values()).map((r) => ({
      ...r,
      avg: r.n ? Math.round(r.total / r.n) : 0,
    }));
  }, [history]);

  const overallAvg = useMemo(() => {
    if (!history.length) return 0;
    const sum = history.reduce((s, a) => s + (a.score || 0), 0);
    return Math.round(sum / history.length);
  }, [history]);

  const bestScore = useMemo(
    () => history.reduce((m, a) => Math.max(m, a.score || 0), 0),
    [history]
  );

  // Simple improvement streak (non-decreasing scores in chronological order)
  const streak = useMemo(() => {
    if (history.length < 2) return history.length ? 1 : 0;
    const rev = [...history].reverse(); // oldest -> newest
    let s = 1;
    for (let i = 1; i < rev.length; i++) {
      if ((rev[i].score || 0) >= (rev[i - 1].score || 0)) s++;
      else s = 1;
    }
    return s;
  }, [history]);

  const openReview = (attempt) => {
    try {
      localStorage.setItem("lastAttempt", JSON.stringify(attempt));
      if (attempt.id) localStorage.setItem("reviewAttemptId", attempt.id);
      setActivePage ? setActivePage("Review Answers") : null;
    } catch {
      alert("Could not open review.");
    }
  };

  const retake = (subject) => {
    try {
      if (subject) localStorage.setItem("selectedSubject", subject);
      localStorage.removeItem("reviewAttemptId");
      setActivePage ? setActivePage("Quiz") : null;
    } catch {
      setActivePage ? setActivePage("Quiz") : null;
    }
  };

  // Pull today's study plan tasks (if any)
  const todayTasks = useMemo(() => {
    if (!studyPlan?.schedule?.length) return [];
    const todayKey = new Date().toDateString();
    const day = studyPlan.schedule.find((d) => new Date(d.dateISO).toDateString() === todayKey);
    return day ? day.items : [];
  }, [studyPlan]);

  return (
    <div className="space-y-6">
      {/* Header + primary actions */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-2xl font-bold">👋 Welcome back</h2>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => setActivePage && setActivePage("Quiz")}
            className="px-4 py-2 rounded bg-blue-600 text-white hover:bg-blue-700"
          >
            Take Quiz
          </button>
          <button
            onClick={() => setActivePage && setActivePage("Attempt History")}
            className="px-4 py-2 rounded bg-gray-200 dark:bg-gray-700 hover:bg-gray-300"
          >
            Attempt History
          </button>
          <button
            onClick={() => setActivePage && setActivePage("Progress Tracker")}
            className="px-4 py-2 rounded bg-indigo-600 text-white hover:bg-indigo-700"
          >
            Progress Tracker
          </button>
          <button
            onClick={() => setActivePage && setActivePage("Study Plan")}
            className="px-4 py-2 rounded bg-emerald-600 text-white hover:bg-emerald-700"
          >
            Study Plan
          </button>
        </div>
      </div>

      {/* Quick stats */}
      <div className="grid gap-3 md:grid-cols-4">
        <div className="p-4 rounded border dark:border-gray-700 bg-white dark:bg-gray-800">
          <p className="text-sm text-gray-600 dark:text-gray-300">Overall Average</p>
          <p className="text-2xl font-bold">{overallAvg}%</p>
        </div>
        <div className="p-4 rounded border dark:border-gray-700 bg-white dark:bg-gray-800">
          <p className="text-sm text-gray-600 dark:text-gray-300">Best Score</p>
          <p className="text-2xl font-bold">{bestScore}%</p>
        </div>
        <div className="p-4 rounded border dark:border-gray-700 bg-white dark:bg-gray-800">
          <p className="text-sm text-gray-600 dark:text-gray-300">Attempts</p>
          <p className="text-2xl font-bold">{history.length}</p>
        </div>
        <div className="p-4 rounded border dark:border-gray-700 bg-white dark:bg-gray-800">
          <p className="text-sm text-gray-600 dark:text-gray-300">Improvement Streak</p>
          <p className="text-2xl font-bold">{streak}×</p>
        </div>
      </div>

      {/* Continue / last attempt & quick retake */}
      <div className="p-4 rounded border dark:border-gray-700 bg-white dark:bg-gray-800">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-lg font-semibold">Continue</h3>
            {lastAttempt ? (
              <p className="text-sm text-gray-600 dark:text-gray-300">
                Last attempt: <b>{lastAttempt.subject}</b> — {lastAttempt.score}% • {fmt(lastAttempt.timestamp)}
              </p>
            ) : selectedSubject ? (
              <p className="text-sm text-gray-600 dark:text-gray-300">
                Selected subject: <b>{selectedSubject}</b>
              </p>
            ) : (
              <p className="text-sm text-gray-600 dark:text-gray-300">
                No attempts yet. Choose a subject and start a quiz!
              </p>
            )}
          </div>
          <div className="flex gap-2">
            {lastAttempt && (
              <button
                onClick={() => openReview(lastAttempt)}
                className="px-3 py-2 rounded bg-gray-200 dark:bg-gray-700 hover:bg-gray-300"
              >
                Review Last Attempt
              </button>
            )}
            <button
              onClick={() => retake(lastAttempt?.subject || selectedSubject || "Mathematics")}
              className="px-3 py-2 rounded bg-blue-600 text-white hover:bg-blue-700"
              title="Start a fresh quiz"
            >
              Retake {lastAttempt?.subject || selectedSubject || "Mathematics"}
            </button>
          </div>
        </div>
      </div>

      {/* Today’s study plan tasks */}
      <div className="p-4 rounded border dark:border-gray-700 bg-white dark:bg-gray-800">
        <div className="flex items-center justify-between mb-2">
          <h3 className="text-lg font-semibold">Today’s Study Plan</h3>
          <button
            onClick={() => setActivePage && setActivePage("Study Plan")}
            className="px-3 py-1 rounded bg-emerald-600 text-white hover:bg-emerald-700"
          >
            Open Plan
          </button>
        </div>
        {todayTasks.length === 0 ? (
          <p className="text-sm text-gray-600 dark:text-gray-300">
            No tasks for today yet. Generate your plan from weak topics in the Study Plan page.
          </p>
        ) : (
          <div className="grid gap-2 md:grid-cols-2">
            {todayTasks.slice(0, 6).map((t) => (
              <div
                key={t.id}
                className={`p-3 rounded border ${
                  t.done ? "bg-green-50 dark:bg-green-900/20 border-green-600" : "bg-gray-50 dark:bg-gray-900/20 border-gray-300"
                }`}
              >
                <div className="flex items-center justify-between">
                  <div>
                    <p className="font-medium">{t.subject} — {t.topic}</p>
                    <p className="text-xs text-gray-600 dark:text-gray-300">
                      Practice: {t.practiceCount} • Missed before: {t.missedCount}
                    </p>
                  </div>
                  <button
                    onClick={() => retake(t.subject)}
                    className="px-2 py-1 rounded bg-blue-600 text-white hover:bg-blue-700 text-xs"
                    title="Start a quiz for this subject now"
                  >
                    Start
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Recent attempts table */}
      <div className="p-4 rounded border dark:border-gray-700 bg-white dark:bg-gray-800">
        <div className="flex items-center justify-between mb-2">
          <h3 className="text-lg font-semibold">Recent Attempts</h3>
          <button
            onClick={() => setActivePage && setActivePage("Attempt History")}
            className="px-3 py-1 rounded bg-gray-200 dark:bg-gray-700 hover:bg-gray-300"
          >
            View All
          </button>
        </div>
        {history.length === 0 ? (
          <p className="text-sm text-gray-600 dark:text-gray-300">No attempts yet. Take your first quiz to see results here.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full text-sm">
              <thead className="bg-gray-100 dark:bg-gray-800">
                <tr>
                  <th className="text-left p-2">Date</th>
                  <th className="text-left p-2">Subject</th>
                  <th className="text-left p-2">Score</th>
                  <th className="text-left p-2">Actions</th>
                </tr>
              </thead>
              <tbody>
                {history.slice(0, 8).map((a) => (
                  <tr key={a.id || a.timestamp} className="border-t dark:border-gray-700">
                    <td className="p-2">{fmt(a.timestamp)}</td>
                    <td className="p-2">{a.subject}</td>
                    <td className="p-2 font-semibold">
                      {a.score}%{" "}
                      {typeof a.timeTakenSeconds === "number" && (
                        <span className="text-xs text-gray-500">• {fmtSeconds(a.timeTakenSeconds)}</span>
                      )}
                    </td>
                    <td className="p-2">
                      <div className="flex flex-wrap gap-2">
                        <button
                          onClick={() => openReview(a)}
                          className="px-3 py-1 rounded bg-emerald-600 text-white hover:bg-emerald-700"
                        >
                          Review
                        </button>
                        <button
                          onClick={() => retake(a.subject)}
                          className="px-3 py-1 rounded bg-blue-600 text-white hover:bg-blue-700"
                        >
                          Retake
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Per-subject snapshot */}
      {bySubject.length > 0 && (
        <div className="p-4 rounded border dark:border-gray-700 bg-white dark:bg-gray-800">
          <h3 className="text-lg font-semibold mb-2">Subjects Snapshot</h3>
          <div className="grid gap-3 md:grid-cols-3">
            {bySubject.map((r) => (
              <div key={r.subject} className="p-3 rounded border dark:border-gray-700 bg-gray-50 dark:bg-gray-900/20">
                <p className="font-medium">{r.subject}</p>
                <p className="text-sm text-gray-600 dark:text-gray-300">Avg: <b>{r.avg}%</b> • Best: <b>{r.best}%</b> • Attempts: <b>{r.n}</b></p>
                <div className="mt-2 flex gap-2">
                  <button
                    onClick={() => retake(r.subject)}
                    className="px-3 py-1 rounded bg-blue-600 text-white hover:bg-blue-700 text-sm"
                  >
                    Take Quiz
                  </button>
                  <button
                    onClick={() => setActivePage && setActivePage("Progress Tracker")}
                    className="px-3 py-1 rounded bg-gray-200 dark:bg-gray-700 hover:bg-gray-300 text-sm"
                  >
                    View Progress
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}


