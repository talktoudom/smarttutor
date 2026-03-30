import React, { useMemo, useState, useEffect } from "react";

function fmtSeconds(total = 0) {
  const s = Math.max(0, Number(total) || 0);
  const m = Math.floor(s / 60).toString().padStart(2, "0");
  const ss = (s % 60).toString().padStart(2, "0");
  return `${m}:${ss}`;
}

export default function AttemptHistory({ setActivePage }) {
  const [subjectFilter, setSubjectFilter] = useState("All");
  const [version, setVersion] = useState(0); // 🔄 bump when cloud/local updates

  // Auto-refresh when realtime sync (or QuizPage) updates localStorage
  useEffect(() => {
    const onUpd = () => setVersion((v) => v + 1);
    window.addEventListener("attemptHistoryUpdated", onUpd);
    return () => window.removeEventListener("attemptHistoryUpdated", onUpd);
  }, []);

  const raw = localStorage.getItem("attemptHistory"); // will change after event
  const history = useMemo(() => {
    try {
      const parsed = JSON.parse(raw || "[]");
      // newest first
      return parsed.sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
    } catch {
      return [];
    }
  }, [raw, version]); // 👈 re-run when version bumps

  const subjects = useMemo(() => {
    const set = new Set(history.map((h) => h.subject));
    return ["All", ...Array.from(set)];
  }, [history]);

  const filtered = useMemo(() => {
    if (subjectFilter === "All") return history;
    return history.filter((h) => h.subject === subjectFilter);
  }, [history, subjectFilter]);

  // Open Review (specific attempt)
  const openReview = (attempt) => {
    try {
      localStorage.setItem("lastAttempt", JSON.stringify(attempt)); // backward compat
      if (attempt.id) localStorage.setItem("reviewAttemptId", attempt.id);
      if (setActivePage) setActivePage("Review Answers");
    } catch (e) {
      console.error("Failed to open review:", e);
      alert("Could not open review.");
    }
  };

  // 🔄 Retake this subject now
  const retake = (attempt) => {
    try {
      if (attempt.subject) localStorage.setItem("selectedSubject", attempt.subject);
      localStorage.removeItem("reviewAttemptId"); // avoid jumping back to review
    } catch {}
    setActivePage ? setActivePage("Quiz") : window.location.reload();
  };

  const clearHistory = () => {
    if (!confirm("This will permanently delete all saved attempts on this device. Continue?")) return;
    localStorage.removeItem("attemptHistory");
    // notify listeners instead of reloading
    window.dispatchEvent(new Event("attemptHistoryUpdated"));
  };

  const fmt = (ts) => {
    try {
      const d = new Date(ts);
      return isNaN(d) ? "Unknown" : d.toLocaleString();
    } catch {
      return "Unknown";
    }
  };

  // Aggregated totals for the filtered view
  const totals = useMemo(() => {
    const t = { n: 0, correct: 0, total: 0, time: 0 };
    for (const a of filtered) {
      t.n += 1;
      const totalQ = Number(a.totalQuestions || (a.questions?.length ?? 0) || 0);
      const correctQ =
        a.correctCount ??
        (a.questions && a.answers
          ? a.questions.reduce(
              (acc, q) => acc + (a.answers[q.number] === q.answer ? 1 : 0),
              0
            )
          : 0);
      t.correct += Number(correctQ || 0);
      t.total += Number(totalQ || 0);
      t.time += Number(a.timeTakenSeconds || 0);
    }
    return t;
  }, [filtered]);

  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-2xl font-bold">🗂 Attempt History</h2>
        <div className="flex items-center gap-2">
          <select
            value={subjectFilter}
            onChange={(e) => setSubjectFilter(e.target.value)}
            className="border rounded px-2 py-1 dark:bg-gray-800"
            title="Filter by subject"
          >
            {subjects.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
          <button
            onClick={clearHistory}
            className="px-3 py-2 rounded bg-red-600 text-white hover:bg-red-700"
            title="Delete all attempts (this device only)"
          >
            Clear History
          </button>
        </div>
      </div>

      {filtered.length === 0 ? (
        <p>No attempts yet. Take a quiz and submit to see it here.</p>
      ) : (
        <div className="overflow-x-auto rounded border dark:border-gray-700">
          <table className="min-w-full text-sm">
            <thead className="bg-gray-100 dark:bg-gray-800">
              <tr>
                <th className="text-left p-3">Date</th>
                <th className="text-left p-3">Subject</th>
                <th className="text-left p-3">Score</th>
                <th className="text-left p-3">Correct / Total</th>
                <th className="text-left p-3">Time</th>
                <th className="text-left p-3">Pace</th>
                <th className="text-left p-3">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((a) => {
                const total = Number(a.totalQuestions || (a.questions?.length ?? 0) || 0);
                const correct =
                  a.correctCount ??
                  (a.questions && a.answers
                    ? a.questions.reduce(
                        (acc, q) => acc + (a.answers[q.number] === q.answer ? 1 : 0),
                        0
                      )
                    : 0);
                const time = Number(a.timeTakenSeconds || 0);
                const paceSec = total ? Math.round(time / total) : 0;

                return (
                  <tr key={a.id || a.timestamp} className="border-t dark:border-gray-700">
                    <td className="p-3">{fmt(a.timestamp)}</td>
                    <td className="p-3">{a.subject}</td>
                    <td className="p-3 font-semibold">{a.score}%</td>
                    <td className="p-3">{correct} / {total}</td>
                    <td className="p-3">{fmtSeconds(time)}</td>
                    <td className="p-3">{paceSec ? fmtSeconds(paceSec) : "—"}</td>
                    <td className="p-3">
                      <div className="flex flex-wrap gap-2">
                        <button
                          onClick={() => openReview(a)}
                          className="px-3 py-1 rounded bg-emerald-600 text-white hover:bg-emerald-700"
                          title="Open the detailed review for this attempt"
                        >
                          Open Review
                        </button>
                        <button
                          onClick={() => retake(a)}
                          className="px-3 py-1 rounded bg-blue-600 text-white hover:bg-blue-700"
                          title="Start a fresh quiz for this subject"
                        >
                          Retake Quiz
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}

              {/* Totals row */}
              <tr className="border-t bg-gray-50 dark:bg-gray-900/20">
                <td className="p-3 font-semibold" colSpan={3}>
                  Totals ({totals.n} attempts)
                </td>
                <td className="p-3 font-semibold">
                  {totals.correct} / {totals.total}
                </td>
                <td className="p-3 font-semibold">{fmtSeconds(totals.time)}</td>
                <td className="p-3 font-semibold">
                  {totals.total ? fmtSeconds(Math.round(totals.time / totals.total)) : "—"}
                </td>
                <td className="p-3"></td>
              </tr>
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}



