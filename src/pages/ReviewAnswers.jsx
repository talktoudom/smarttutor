import React from "react";

function fmtSeconds(total = 0) {
  const s = Math.max(0, Number(total) || 0);
  const m = Math.floor(s / 60).toString().padStart(2, "0");
  const ss = (s % 60).toString().padStart(2, "0");
  return `${m}:${ss}`;
}

function loadAttemptForReview() {
  // 1) If a specific attempt id was set, try to find it in attemptHistory
  const reviewId = localStorage.getItem("reviewAttemptId");
  if (reviewId) {
    try {
      const all = JSON.parse(localStorage.getItem("attemptHistory") || "[]");
      const found = Array.isArray(all) ? all.find((a) => a.id === reviewId) : null;
      if (found) return found;
    } catch {
      // ignore and fall back
    }
  }
  // 2) Fallback to lastAttempt
  try {
    return JSON.parse(localStorage.getItem("lastAttempt") || "null");
  } catch {
    return null;
  }
}

export default function ReviewAnswers() {
  const attempt = loadAttemptForReview();

  if (!attempt || !attempt.questions || !attempt.questions.length) {
    return (
      <div>
        <h2 className="text-2xl font-bold mb-4">📘 Review Answers</h2>
        <p>No recent attempt found. Finish a quiz to review your answers here.</p>
      </div>
    );
  }

  const { subject, score, answers = {}, questions = [], timeTakenSeconds, timestamp } = attempt;
  const pace = questions.length ? (timeTakenSeconds || 0) / questions.length : 0;

  return (
    <div>
      {/* Header */}
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-2xl font-bold">📘 {subject} — Review Answers</h2>
        <div className="text-right">
          <p className="font-semibold text-green-600">Score: {Number(score) || 0}%</p>
          <p className="text-xs text-gray-500">
            {new Date(timestamp || Date.now()).toLocaleString()}
          </p>
        </div>
      </div>

      {/* Summary cards */}
      <div className="mb-4 grid gap-2 sm:grid-cols-3">
        <div className="p-3 rounded border dark:border-gray-700 bg-white dark:bg-gray-800">
          <p className="text-xs text-gray-600 dark:text-gray-300">Total Questions</p>
          <p className="text-lg font-semibold">{questions.length}</p>
        </div>
        <div className="p-3 rounded border dark:border-gray-700 bg-white dark:bg-gray-800">
          <p className="text-xs text-gray-600 dark:text-gray-300">Time Taken</p>
          <p className="text-lg font-semibold">{fmtSeconds(timeTakenSeconds)}</p>
        </div>
        <div className="p-3 rounded border dark:border-gray-700 bg-white dark:bg-gray-800">
          <p className="text-xs text-gray-600 dark:text-gray-300">Avg. Pace</p>
          <p className="text-lg font-semibold">
            {pace ? `${fmtSeconds(Math.round(pace))} / question` : "—"}
          </p>
        </div>
      </div>

      {/* Questions */}
      {questions.map((q) => {
        const chosen = answers[q.number];
        const isCorrect = chosen === q.answer;

        return (
          <div key={q.number} className="mb-4 p-4 border rounded bg-white dark:bg-gray-800">
            <p className="font-medium mb-2">
              {q.number}. {q.question}
            </p>

            {q.image && (
              <div className="mb-2">
                <img
                  src={q.image}
                  alt={`Question ${q.number}`}
                  className="max-h-48 rounded border"
                />
              </div>
            )}

            <div className="space-y-1">
              {Object.entries(q.options).map(([letter, text]) => {
                const base = "block px-2 py-1 rounded border";
                const normal = "border-gray-300";
                const correctCls = "border-green-600 bg-green-50 dark:bg-green-900/20";
                const wrongCls = "border-red-600 bg-red-50 dark:bg-red-900/20";

                let cls = `${base} ${normal}`;
                if (letter === q.answer) cls = `${base} ${correctCls}`;
                if (chosen === letter && letter !== q.answer) cls = `${base} ${wrongCls}`;

                return (
                  <div key={letter} className={cls}>
                    {letter}. {text}
                  </div>
                );
              })}
            </div>

            <div className="mt-3 text-sm">
              <p className={`font-semibold ${isCorrect ? "text-green-700" : "text-red-600"}`}>
                {isCorrect ? "✅ Correct" : `❌ Your choice: ${chosen || "—"} (Answer: ${q.answer})`}
              </p>
              <p className="mt-1 text-gray-700 dark:text-gray-300">
                <span className="font-medium">Explanation:</span>{" "}
                {q.explanation ? q.explanation : "No explanation provided for this question."}
              </p>
            </div>
          </div>
        );
      })}
    </div>
  );
}


