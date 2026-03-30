import React, { useEffect, useMemo, useState } from "react";

// ------- constants / helpers -------
const PLAN_KEY = "studyPlan";

function getWeakTopicsFromHistory(history) {
  // subject -> Map(topic -> missedCount)
  const map = new Map();
  for (const a of history) {
    const subject = a.subject || "Unknown";
    if (!Array.isArray(a.questions) || !a.answers) continue;

    if (!map.has(subject)) map.set(subject, new Map());
    const tmap = map.get(subject);

    for (const q of a.questions) {
      const chosen = a.answers[q.number];
      const correct = q.answer;
      if (!chosen || chosen === correct) continue;

      const topic = q.topic || q.section || q.category;
      if (!topic) continue;

      tmap.set(topic, (tmap.get(topic) || 0) + 1);
    }
  }

  // Return [{subject, topics:[{name, missed}]}], sorted by missed desc
  return Array.from(map.entries()).map(([subject, tmap]) => ({
    subject,
    topics: Array.from(tmap.entries())
      .map(([name, missed]) => ({ name, missed }))
      .sort((a, b) => b.missed - a.missed),
  }));
}

function generate7DayPlan(weakTopics, opts = {}) {
  const days = opts.days ?? 7;
  const perTopicPractice = opts.perTopicPractice ?? 15;
  const start = new Date();

  const tasks = [];
  let dayIndex = 0;

  for (const { subject, topics } of weakTopics) {
    const topN = opts.topNPerSubject ?? 3;
    const pick = topics.slice(0, Math.max(1, topN));

    for (const t of pick) {
      const due = new Date(start);
      due.setDate(start.getDate() + (dayIndex % days));

      tasks.push({
        id: `${subject}-${t.name}-${due.toISOString()}`,
        subject,
        topic: t.name,
        missedCount: t.missed,
        practiceCount: perTopicPractice,
        dueDateISO: due.toISOString(),
        done: false,
      });

      dayIndex++;
    }
  }

  // Group by day for rendering
  const byDay = new Map();
  for (const task of tasks) {
    const key = new Date(task.dueDateISO).toDateString();
    if (!byDay.has(key)) byDay.set(key, []);
    byDay.get(key).push(task);
  }

  const schedule = Array.from(byDay.entries())
    .map(([label, items]) => ({
      label,
      dateISO: items[0].dueDateISO,
      items: items.sort((a, b) => a.subject.localeCompare(b.subject)),
    }))
    .sort((a, b) => new Date(a.dateISO) - new Date(b.dateISO));

  return { generatedAt: new Date().toISOString(), schedule };
}

// ---------------- component ----------------
export default function StudyPlan() {
  // Load saved plan if any
  const [plan, setPlan] = useState(() => {
    try {
      const raw = localStorage.getItem(PLAN_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  });

  // Auto-update toggle (persisted)
  const [autoUpdate, setAutoUpdate] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("studyPlanAutoUpdate") || "true");
    } catch {
      return true;
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem("studyPlanAutoUpdate", JSON.stringify(autoUpdate));
    } catch {}
  }, [autoUpdate]);

  // Load attemptHistory (newest first)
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

  // Weak topic summary
  const weakTopics = useMemo(() => getWeakTopicsFromHistory(history), [history]);
  const hasTopicData = weakTopics.some((s) => s.topics.length > 0);

  const regeneratePlan = (opts = {}) => {
    if (!hasTopicData) {
      alert('No topic data found. Add "topic" (or "section"/"category") to your question JSON to enable Study Plan.');
      return;
    }
    const newPlan = generate7DayPlan(weakTopics, opts);
    setPlan(newPlan);
  };

  const savePlan = () => {
    try {
      localStorage.setItem(PLAN_KEY, JSON.stringify(plan));
      alert("Study plan saved.");
    } catch (e) {
      console.error("Failed to save plan:", e);
      alert("Could not save plan.");
    }
  };

  const clearPlan = () => {
    if (!confirm("Delete the saved study plan?")) return;
    localStorage.removeItem(PLAN_KEY);
    setPlan(null);
  };

  const toggleDone = (taskId) => {
    setPlan((prev) => {
      if (!prev) return prev;
      const next = {
        ...prev,
        schedule: prev.schedule.map((day) => ({
          ...day,
          items: day.items.map((it) =>
            it.id === taskId ? { ...it, done: !it.done } : it
          ),
        })),
      };
      return next;
    });
  };

  // Auto-suggest a plan on first load if no plan but we have topic data
  useEffect(() => {
    if (!plan && hasTopicData) {
      const def = generate7DayPlan(weakTopics);
      setPlan(def);
    }
  }, [plan, hasTopicData, weakTopics]);

  // 🔄 Listen for new attempts from QuizPage and auto-regenerate (if enabled)
  useEffect(() => {
    const onUpdate = () => {
      if (!autoUpdate) return;
      try {
        const raw = localStorage.getItem("attemptHistory") || "[]";
        const arr = JSON.parse(raw);
        const sorted = Array.isArray(arr)
          ? [...arr].sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0))
          : [];
        const wt = getWeakTopicsFromHistory(sorted);
        if (wt.some((s) => s.topics.length > 0)) {
          const newPlan = generate7DayPlan(wt);
          setPlan(newPlan);
        }
      } catch (e) {
        console.error("Failed to auto-update study plan:", e);
      }
    };
    window.addEventListener("attemptHistoryUpdated", onUpdate);
    return () => window.removeEventListener("attemptHistoryUpdated", onUpdate);
  }, [autoUpdate]);

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
        <h2 className="text-2xl font-bold">📚 Study Plan</h2>
        <div className="flex flex-wrap items-center gap-3">
          <label className="inline-flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={autoUpdate}
              onChange={(e) => setAutoUpdate(e.target.checked)}
            />
            Auto-update after new attempts
          </label>
          <button
            onClick={() =>
              regeneratePlan({ topNPerSubject: 3, perTopicPractice: 15 })
            }
            className="px-3 py-2 rounded bg-blue-600 text-white hover:bg-blue-700"
            title="Rebuild plan from your weak topics"
          >
            Regenerate from Weak Topics
          </button>
          <button
            onClick={savePlan}
            disabled={!plan}
            className={`px-3 py-2 rounded ${
              plan
                ? "bg-emerald-600 hover:bg-emerald-700 text-white"
                : "bg-emerald-300 text-white cursor-not-allowed"
            }`}
            title="Save current plan"
          >
            Save Plan
          </button>
          <button
            onClick={clearPlan}
            className="px-3 py-2 rounded bg-red-600 text-white hover:bg-red-700"
            title="Delete saved plan"
          >
            Clear Plan
          </button>
        </div>
      </div>

      {/* Weak Topics summary */}
      <div className="mb-6">
        <h3 className="text-lg font-semibold mb-2">🎯 Weak Topics (based on your mistakes)</h3>
        {weakTopics.length === 0 ? (
          <p>No attempts yet. Take some quizzes first.</p>
        ) : (
          <div className="grid gap-3 md:grid-cols-2">
            {weakTopics.map(({ subject, topics }) => (
              <div
                key={subject}
                className="p-4 rounded border dark:border-gray-700 bg-white dark:bg-gray-800"
              >
                <h4 className="font-bold mb-2">{subject}</h4>
                {topics.length === 0 ? (
                  <p className="text-sm text-gray-600 dark:text-gray-300">
                    No topic-level data found.
                  </p>
                ) : (
                  <ul className="text-sm space-y-1">
                    {topics.slice(0, 8).map((t) => (
                      <li
                        key={t.name}
                        className="flex items-center justify-between"
                      >
                        <span>{t.name}</span>
                        <span className="px-2 py-0.5 rounded bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-300">
                          {t.missed} missed
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Schedule */}
      <h3 className="text-lg font-semibold mb-2">🗓️ 7-Day Schedule</h3>
      {!plan ? (
        <p>No plan yet. Click “Regenerate from Weak Topics”.</p>
      ) : plan.schedule.length === 0 ? (
        <p>
          No tasks generated. Ensure your questions include a{" "}
          <code>topic</code>, <code>section</code>, or <code>category</code>{" "}
          field.
        </p>
      ) : (
        <div className="space-y-4">
          {plan.schedule.map((day) => (
            <div
              key={day.label}
              className="p-4 rounded border dark:border-gray-700 bg-white dark:bg-gray-800"
            >
              <div className="flex items-center justify-between mb-2">
                <h4 className="font-semibold">{day.label}</h4>
                <span className="text-sm text-gray-600 dark:text-gray-300">
                  {new Date(day.dateISO).toLocaleDateString()}
                </span>
              </div>
              <div className="space-y-2">
                {day.items.map((task) => (
                  <div
                    key={task.id}
                    className={`flex items-center justify-between p-2 rounded border ${
                      task.done
                        ? "bg-green-50 dark:bg-green-900/20 border-green-600"
                        : "bg-gray-50 dark:bg-gray-900/20 border-gray-300"
                    }`}
                  >
                    <div>
                      <p className="font-medium">
                        {task.subject} — {task.topic}
                      </p>
                      <p className="text-xs text-gray-600 dark:text-gray-300">
                        Suggested practice: {task.practiceCount} questions •
                        Missed previously: {task.missedCount}
                      </p>
                    </div>
                    <button
                      onClick={() => toggleDone(task.id)}
                      className={`px-3 py-1 rounded ${
                        task.done
                          ? "bg-gray-300 dark:bg-gray-700"
                          : "bg-emerald-600 hover:bg-emerald-700 text-white"
                      }`}
                    >
                      {task.done ? "Mark Undone" : "Mark Done"}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

