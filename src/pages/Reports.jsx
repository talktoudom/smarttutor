import React, { useEffect, useMemo, useState } from "react";

/** SmartTutor Reports (no backend)
 * - Reads attempts from localStorage ("smarttutor_scores" + legacy "st_local_scores")
 * - Filters by Subject + Timeframe
 * - Shows KPIs, trend chart (CSS bars), and recent attempts table
 * - Future: if you add topic tags to questions and save per-attempt breakdowns,
 *   you can compute "weak topics" here too.
 */

const TIMEFRAMES = [
  { label: "All-time", value: "ALL_TIME" },
  { label: "Last 30 days", value: "LAST_30_DAYS" },
  { label: "Last 7 days", value: "LAST_7_DAYS" },
];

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

export default function Reports() {
  const [timeframe, setTimeframe] = useState("ALL_TIME");
  const [subject, setSubject] = useState("All Subjects");

  // Load & normalize attempts once
  const allAttempts = useMemo(() => readAttempts(), []);

  // Subjects: merge defaults with discovered
  const subjects = useMemo(() => {
    const discovered = new Set(allAttempts.map((a) => a.subject).filter(Boolean));
    const merged = new Set([...DEFAULT_SUBJECTS, ...discovered]);
    return ["All Subjects", ...Array.from(merged).sort()];
  }, [allAttempts]);

  // Filtered data
  const filtered = useMemo(
    () => filterAttempts(allAttempts, { timeframe, subject }),
    [allAttempts, timeframe, subject]
  );

  // Aggregates
  const kpis = useMemo(() => computeKpis(filtered), [filtered]);
  const trend = useMemo(() => buildTrend(filtered), [filtered]); // last 10 scores newest-last
  const recent = useMemo(() => [...filtered].reverse().slice(0, 15), [filtered]); // newest first

  return (
    <div className="p-4 md:p-6">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">📊 Reports</h1>
          <p className="text-sm text-gray-600 dark:text-gray-300">
            Track performance across subjects and time.
          </p>
        </div>
        <div className="flex gap-2">
          <select
            className="border rounded-lg px-3 py-2"
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
          >
            {subjects.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
          <select
            className="border rounded-lg px-3 py-2"
            value={timeframe}
            onChange={(e) => setTimeframe(e.target.value)}
          >
            {TIMEFRAMES.map((t) => (
              <option key={t.value} value={t.value}>{t.label}</option>
            ))}
          </select>
        </div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mt-6">
        <KpiCard label="Attempts" value={kpis.attempts} />
        <KpiCard label="Average %" value={fmtPercent(kpis.avg)} />
        <KpiCard label="Best %" value={fmtPercent(kpis.best)} />
        <KpiCard label="Last Attempt" value={kpis.lastWhen || "—"} />
      </div>

      {/* Trend */}
      <div className="mt-6">
        <div className="flex items-center justify-between mb-2">
          <h2 className="text-lg font-semibold">Trend (last {trend.points.length} attempts)</h2>
          <div className="text-sm text-gray-600 dark:text-gray-300">
            {trend.direction === "up" ? "📈 Improving" :
             trend.direction === "down" ? "📉 Declining" :
             "➖ Stable"}
          </div>
        </div>
        <BarTrend points={trend.points} />
      </div>

      {/* Recent Attempts */}
      <div className="mt-6">
        <h3 className="text-lg font-semibold mb-2">Recent attempts</h3>
        {recent.length === 0 ? (
          <div className="rounded-xl border border-dashed p-6 text-center text-sm text-gray-600">
            No attempts yet. Take a quiz to generate your first report.
          </div>
        ) : (
          <div className="rounded-xl border overflow-x-auto">
            <table className="w-full min-w-[720px]">
              <thead className="bg-gray-50 text-left text-sm">
                <tr>
                  <th className="px-4 py-3">When</th>
                  <th className="px-4 py-3">Subject</th>
                  <th className="px-4 py-3">Score</th>
                  <th className="px-4 py-3">%</th>
                </tr>
              </thead>
              <tbody>
                {recent.map((r, i) => (
                  <tr key={r.id || i} className={i % 2 ? "bg-white" : "bg-gray-50/50"}>
                    <td className="px-4 py-3">{fmtDate(r.createdAt)}</td>
                    <td className="px-4 py-3">{r.subject || "—"}</td>
                    <td className="px-4 py-3">{safeInt(r.correct)}/{safeInt(r.total)}</td>
                    <td className="px-4 py-3 font-semibold">{safePercent(r.percentage)}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Future section: Weak Topics (requires per-question topic tags saved on attempt)
      <div className="mt-6">
        <h3 className="text-lg font-semibold mb-2">Weak topics</h3>
        <p className="text-sm text-gray-600">Tag questions by topic and save misses to power this.</p>
      </div>
      */}
    </div>
  );
}

/* ---------------- Components ---------------- */

function KpiCard({ label, value }) {
  return (
    <div className="rounded-xl border p-4">
      <div className="text-sm text-gray-600 dark:text-gray-300">{label}</div>
      <div className="text-2xl font-semibold mt-1">{value}</div>
    </div>
  );
}

function BarTrend({ points }) {
  // points: array of percent numbers (0..100), newest last
  const maxH = 100; // represent height as percentage
  return (
    <div className="rounded-xl border p-4">
      {points.length === 0 ? (
        <div className="text-sm text-gray-600">No data yet.</div>
      ) : (
        <div className="flex items-end gap-2 h-40">
          {points.map((p, i) => (
            <div key={i} className="flex flex-col items-center gap-1 min-w-4">
              <div
                className="w-4 rounded-t bg-blue-600 dark:bg-blue-500"
                style={{ height: `${Math.max(2, Math.min(maxH, p))}%` }}
                title={`${Math.round(p)}%`}
              />
              <div className="text-[10px] text-gray-500">{Math.round(p)}%</div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/* ---------------- Helpers ---------------- */

function readAttempts() {
  try {
    const a = JSON.parse(localStorage.getItem("smarttutor_scores") || "[]");
    const b = JSON.parse(localStorage.getItem("st_local_scores") || "[]");
    const merged = [...a, ...b];
    return merged.map(normalizeAttempt).filter(Boolean);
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
      subject: r.subject || r.selectedSubject || "—",
      total,
      correct,
      percentage: pct,
      createdAt: normalizeDate(r.createdAt) || new Date(),
    };
  } catch {
    return null;
  }
}

function filterAttempts(list, { timeframe, subject }) {
  const now = Date.now();
  let start = null;
  if (timeframe === "LAST_7_DAYS") start = now - 7 * 24 * 60 * 60 * 1000;
  if (timeframe === "LAST_30_DAYS") start = now - 30 * 24 * 60 * 60 * 1000;

  return list.filter((r) => {
    const okSubj = subject === "All Subjects" || r.subject === subject;
    const okTime = !start || (r.createdAt && r.createdAt.getTime() >= start);
    return okSubj && okTime;
  });
}

function computeKpis(list) {
  const attempts = list.length;
  if (attempts === 0) return { attempts: 0, avg: 0, best: 0, lastWhen: "—" };
  const sum = list.reduce((s, r) => s + (Number(r.percentage) || 0), 0);
  const best = Math.max(...list.map((r) => Number(r.percentage) || 0));
  const lastWhen = fmtDate(list[list.length - 1].createdAt);
  return { attempts, avg: sum / attempts, best, lastWhen };
}

function buildTrend(list) {
  const last10 = list.slice(-10); // oldest->newest
  const points = last10.map((r) => safePercent(r.percentage));
  if (points.length < 2) return { points, direction: "flat" };
  const first = points[0];
  const last = points[points.length - 1];
  const direction = last > first ? "up" : last < first ? "down" : "flat";
  return { points, direction };
}

function fmtPercent(n) {
  const x = Number(n);
  return Number.isFinite(x) ? `${Math.round(x)}%` : "0%";
}

function safeInt(n, d = 0) {
  const x = parseInt(n, 10);
  return Number.isFinite(x) ? x : d;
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

function fmtDate(d) {
  if (!d) return "—";
  try {
    return d instanceof Date ? d.toLocaleString() : new Date(d).toLocaleString();
  } catch {
    return "—";
  }
}
