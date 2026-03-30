import React, { useMemo, useState } from "react";
import { Bar } from "react-chartjs-2";
import {
  Chart as ChartJS,
  BarElement,
  CategoryScale,
  LinearScale,
  Title,
  Tooltip,
  Legend,
} from "chart.js";

ChartJS.register(BarElement, CategoryScale, LinearScale, Title, Tooltip, Legend);

export default function ProgressTracker() {
  // ✅ Load attempts from attemptHistory (array)
  const history = useMemo(() => {
    try {
      const raw = localStorage.getItem("attemptHistory") || "[]";
      const arr = JSON.parse(raw);
      return Array.isArray(arr)
        ? [...arr].sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0)) // newest first
        : [];
    } catch {
      return [];
    }
  }, []);

  // Group by subject + compute stats
  const bySubject = useMemo(() => {
    const map = new Map();
    for (const a of history) {
      const subject = a.subject || "Unknown";
      if (!map.has(subject)) {
        map.set(subject, {
          subject,
          attempts: [],
          avg: 0,
          latest: null,
          best: 0,
          weakTopicCounts: new Map(), // topic -> incorrect count
        });
      }
      const row = map.get(subject);
      row.attempts.push(a);

      // weak topics (optional; only if q.topic exists)
      if (Array.isArray(a.questions) && a.answers) {
        for (const q of a.questions) {
          const chosen = a.answers[q.number];
          const isWrong = chosen && chosen !== q.answer;
          const topic = q.topic || q.section || q.category; // be flexible
          if (isWrong && topic) {
            row.weakTopicCounts.set(topic, (row.weakTopicCounts.get(topic) || 0) + 1);
          }
        }
      }
    }
    for (const row of map.values()) {
      const list = row.attempts;
      if (list.length) {
        const sum = list.reduce((s, x) => s + (x.score || 0), 0);
        row.avg = Math.round(sum / list.length);
        row.latest = list[0]?.score ?? null; // we sorted newest first
        row.best = list.reduce((m, x) => Math.max(m, x.score || 0), 0);
      }
    }
    return Array.from(map.values()).sort((a, b) => a.subject.localeCompare(b.subject));
  }, [history]);

  const subjects = bySubject.map(r => r.subject);
  const avgScores = bySubject.map(r => r.avg);
  const latestScores = bySubject.map(r => (r.latest ?? 0));

  const data = {
    labels: subjects,
    datasets: [
      { label: "Average (%)", data: avgScores, backgroundColor: "#3B82F6", borderRadius: 5 },
      { label: "Latest (%)", data: latestScores, backgroundColor: "#10B981", borderRadius: 5 },
    ],
  };

  const options = {
    responsive: true,
    scales: { y: { beginAtZero: true, max: 100 } },
    plugins: { legend: { position: "top" } },
  };

  const hasAnyAttempts = history.length > 0;

  const fmt = (ts) => {
    try {
      const d = new Date(ts);
      return isNaN(d) ? "Unknown" : d.toLocaleString();
    } catch {
      return "Unknown";
    }
  };

  // 🔽 CSV EXPORT
  const exportCSV = () => {
    const rows = [
      [
        "Attempt ID",
        "Subject",
        "Score",
        "Timestamp",
        "Question Number",
        "Chosen",
        "Correct Answer",
        "Correct?",
        "Topic",
        "Question Text",
      ],
    ];
    for (const a of history) {
      if (!Array.isArray(a.questions)) {
        rows.push([a.id || "", a.subject || "", a.score ?? "", fmt(a.timestamp), "", "", "", "", "", ""]);
        continue;
      }
      for (const q of a.questions) {
        const chosen = a.answers ? a.answers[q.number] : undefined;
        const correct = q.answer;
        const isCorrect = chosen === correct ? "Yes" : "No";
        const topic = q.topic || q.section || q.category || "";
        rows.push([
          a.id || "",
          a.subject || "",
          a.score ?? "",
          fmt(a.timestamp),
          q.number ?? "",
          chosen ?? "",
          correct ?? "",
          isCorrect,
          topic,
          (q.question || "").replace(/\s+/g, " ").slice(0, 160), // keep it tidy
        ]);
      }
    }
    const csv = rows
      .map(r =>
        r
          .map((cell) => {
            const s = String(cell ?? "");
            // escape quotes
            const esc = s.replace(/"/g, '""');
            // wrap if contains comma/quote/newline
            return /[",\n]/.test(esc) ? `"${esc}"` : esc;
          })
          .join(",")
      )
      .join("\n");

    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    const date = new Date().toISOString().slice(0, 10);
    a.download = `SmartTutor_Attempts_${date}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-2xl font-bold">📈 Your Progress Tracker</h2>
        <button
          onClick={exportCSV}
          disabled={!hasAnyAttempts}
          className={`px-3 py-2 rounded ${
            hasAnyAttempts ? "bg-blue-600 text-white hover:bg-blue-700" : "bg-blue-300 text-white cursor-not-allowed"
          }`}
          title={hasAnyAttempts ? "Download CSV of all attempts" : "No attempts to export yet"}
        >
          Export CSV
        </button>
      </div>

      {!hasAnyAttempts ? (
        <p>No attempts yet. Take a quiz to see your progress here.</p>
      ) : (
        <>
          <div className="max-w-4xl bg-white dark:bg-gray-800 p-4 rounded shadow mb-8">
            <Bar data={data} options={options} />
          </div>

          {/* Weak Topics per subject */}
          <h3 className="text-xl font-semibold mb-3">🎯 Weak Topics</h3>
          <div className="grid gap-3 md:grid-cols-2 mb-8">
            {bySubject.map(({ subject, weakTopicCounts }) => {
              const list = Array.from(weakTopicCounts.entries())
                .sort((a, b) => b[1] - a[1])
                .slice(0, 5); // top 5
              return (
                <div key={subject} className="p-4 rounded border dark:border-gray-700 bg-white dark:bg-gray-800">
                  <h4 className="font-bold mb-2">{subject}</h4>
                  {list.length === 0 ? (
                    <p className="text-sm text-gray-600 dark:text-gray-300">
                      No topic-level data yet{` (add "topic" to your question JSON to enable)`}.
                    </p>
                  ) : (
                    <ul className="space-y-1 text-sm">
                      {list.map(([topic, count]) => (
                        <li key={topic} className="flex items-center justify-between">
                          <span>{topic}</span>
                          <span className="px-2 py-0.5 rounded bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-300">
                            {count} missed
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              );
            })}
          </div>

          {/* Attempts table (grouped by subject) */}
          <h3 className="text-xl font-semibold mb-3">🗂️ Attempt History</h3>
          <div className="space-y-6">
            {bySubject.map(({ subject, attempts }) => (
              <div key={subject} className="bg-white dark:bg-gray-800 p-4 rounded shadow">
                <div className="flex items-center justify-between mb-2">
                  <h4 className="font-bold">{subject}</h4>
                  <p className="text-sm text-gray-600 dark:text-gray-300">Attempts: {attempts.length}</p>
                </div>
                <div className="overflow-x-auto">
                  <table className="min-w-full text-sm">
                    <thead>
                      <tr className="text-left border-b border-gray-200 dark:border-gray-700">
                        <th className="py-2 pr-4">Date</th>
                        <th className="py-2 pr-4">Score</th>
                        <th className="py-2 pr-4">Correct</th>
                        <th className="py-2 pr-4">Total</th>
                      </tr>
                    </thead>
                    <tbody>
                      {attempts.map((a, idx) => {
                        const total = (a.questions && a.questions.length) || 0;
                        let correct = 0;
                        if (a.questions && a.answers) {
                          for (const q of a.questions) {
                            if (a.answers[q.number] === q.answer) correct++;
                          }
                        }
                        return (
                          <tr key={(a.id || a.timestamp || idx) + subject} className="border-b border-gray-100 dark:border-gray-700">
                            <td className="py-2 pr-4">{fmt(a.timestamp)}</td>
                            <td className="py-2 pr-4 font-semibold">{a.score}%</td>
                            <td className="py-2 pr-4">{correct}</td>
                            <td className="py-2 pr-4">{total}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

