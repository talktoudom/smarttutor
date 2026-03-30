import React, { useState, useEffect } from "react";
import { useProgress } from "../context/ProgressContext.jsx";
import { awardBadges } from "../lib/badges.js";             // 🏅
import BadgeCongrats from "../components/BadgeCongrats.jsx"; // 🏅 modal

/* ---- Leaderboard save helper (localStorage) ---- */
function saveAttemptToLocalStorage({ subject, percentage, total, correct }) {
  try {
    const key = "smarttutor_scores";
    const prev = JSON.parse(localStorage.getItem(key) || "[]");
    prev.push({
      id: Date.now(),
      subject,
      percentage,
      total,
      correct,
      createdAt: new Date().toISOString(),
      displayName: "You",
    });
    localStorage.setItem(key, JSON.stringify(prev));
  } catch (e) {
    console.warn("Could not persist attempt to localStorage:", e);
  }
}

export default function PastQuestions({ subject }) {
  const { updateProgress } = useProgress();
  const [questions, setQuestions] = useState([]);
  const [answers, setAnswers] = useState({});
  const [score, setScore] = useState(null);
  const [quizFinished, setQuizFinished] = useState(false);

  // 🏅 state to show modal
  const [newBadges, setNewBadges] = useState([]);

  // Load questions for subject
  useEffect(() => {
    if (!subject) return;

    // reset UI state when subject changes
    setQuestions([]);
    setAnswers({});
    setScore(null);
    setQuizFinished(false);
    setNewBadges([]); // ensure modal closes on subject change

    fetch(`/data/${subject}.json`)
      .then((res) => res.json())
      .then((data) => setQuestions(Array.isArray(data.questions) ? data.questions : []))
      .catch((err) => console.error("Error loading questions:", err));

    // also clear modal on unmount just in case
    return () => setNewBadges([]);
  }, [subject]);

  const handleOptionChange = (qNumber, option) => {
    setAnswers((prev) => ({ ...prev, [qNumber]: option }));
  };

  const handleSubmit = () => {
    if (!questions.length) return;

    let correctCount = 0;
    questions.forEach((q) => {
      if (answers[q.number] === q.answer) correctCount++;
    });

    const finalScore = Math.round((correctCount / questions.length) * 100);
    setScore(finalScore);
    setQuizFinished(true);

    updateProgress(subject, finalScore);

    const attempt = {
      subject,
      percentage: finalScore,
      total: questions.length,
      correct: correctCount,
    };
    saveAttemptToLocalStorage(attempt);

    // 🏅 award & show modal
    try {
      const earned = awardBadges({
        ...attempt,
        createdAt: new Date().toISOString(),
        displayName: "You",
      });
      if (Array.isArray(earned) && earned.length) {
        setNewBadges(earned);
      }
    } catch (e) {
      console.warn("Badges award failed:", e);
    }
  };

  return (
    <div>
      <h2 className="text-2xl font-bold mb-4">📚 {subject} Past Questions</h2>

      {questions.length === 0 ? (
        <p>Loading questions...</p>
      ) : (
        <>
          {questions.map((q) => (
            <div key={q.number} className="mb-4 p-4 border rounded">
              <p className="font-medium">
                {q.number}. {q.question}
              </p>
              <div className="mt-2">
                {Object.entries(q.options).map(([letter, text]) => (
                  <label key={letter} className="block cursor-pointer">
                    <input
                      type="radio"
                      name={`q${q.number}`}
                      value={letter}
                      checked={answers[q.number] === letter}
                      onChange={() => handleOptionChange(q.number, letter)}
                      className="mr-2"
                    />
                    {letter}. {text}
                  </label>
                ))}
              </div>
            </div>
          ))}

          {!quizFinished ? (
            <button
              onClick={handleSubmit}
              className="bg-blue-600 text-white px-4 py-2 rounded hover:bg-blue-700"
            >
              Submit Quiz
            </button>
          ) : (
            <p className="mt-4 text-lg font-semibold">✅ You scored: {score}%</p>
          )}
        </>
      )}

      {/* 🏅 Modal for new badges */}
      <BadgeCongrats badges={newBadges} onClose={() => setNewBadges([])} />
    </div>
  );
}
