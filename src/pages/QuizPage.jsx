// src/pages/QuizPage.jsx
import React, { useEffect, useMemo, useRef, useState } from "react";
import { useProgress } from "../context/ProgressContext.jsx";
import { saveAttemptToCloud, saveProgressToCloud } from "../lib/progressSync.js";
import { isProUser } from "../lib/usageLimits.js";
import { useToast } from "../components/Toast.jsx";
import { readPartnerCookie } from "../lib/partnerRef";
import { MathJax } from "better-react-mathjax";
import QuestionCard from "../components/QuestionCard.jsx";
// ---------------------------
// Timer + weekly paywall settings
// ---------------------------
const DEFAULT_DURATION_MINUTES = 90;
const FREE_WEEKLY_QUESTION_LIMIT = 10;

// ✅ DEV bypass helper (querystring OR remembered localStorage flag)
function isDevBypassOn() {
  try {
    const qs = new URLSearchParams(window.location.search);
    if (qs.get("devBypassLimits") === "1") return true;
    return localStorage.getItem("devBypassLimits") === "1";
  } catch {
    return false;
  }
}

// ISO week key (resets weekly; week starts Monday)
function getISOWeekKey(d = new Date()) {
  const date = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  date.setUTCDate(date.getUTCDate() + 4 - (date.getUTCDay() || 7));
  const yearStart = new Date(Date.UTC(date.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil((((date - yearStart) / 86400000) + 1) / 7);
  const year = date.getUTCFullYear();
  return `${year}-W${String(weekNo).padStart(2, "0")}`;
}
function weeklyUsageStorageKey() {
  return `freeWeeklyUsage:${getISOWeekKey()}`;
}
function getUsedThisWeek() {
  try {
    return Number(localStorage.getItem(weeklyUsageStorageKey()) || 0);
  } catch {
    return 0;
  }
}
function setUsedThisWeek(n) {
  try {
    localStorage.setItem(
      weeklyUsageStorageKey(),
      String(Math.max(0, Number(n) || 0))
    );
  } catch {}
}
function incrementUsedThisWeek(delta) {
  const used = getUsedThisWeek();
  const next = used + (Number(delta) || 0);
  setUsedThisWeek(next);
  return next;
}

// ---------------------------
// MathML-safe rendering
// ---------------------------

// Escape HTML for safety
function escapeHtml(s) {
  return String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

/**
 * Convert a string that may contain MathML (<math>...</math>)
 * into SAFE HTML where:
 * - normal text is escaped
 * - MathML blocks are re-inserted unescaped
 */
function toSafeHtmlPreserveMathML(input) {
  if (input == null) return "";

  let s = String(input);

  // fix a common scrape artifact: </math>=1, when MathML already contains "=1"
  s = s.replace(/<\/math>\s*=\s*1\s*,/gi, "</math>,");

  const mathBlocks = [];
  s = s.replace(/<math[\s\S]*?<\/math>/gi, (m) => {
    const idx = mathBlocks.length;
    mathBlocks.push(m);
    return `@@MATH_BLOCK_${idx}@@`;
  });

  // escape everything else
  let escaped = escapeHtml(s);

  // re-insert MathML blocks (unescaped)
  escaped = escaped.replace(/@@MATH_BLOCK_(\d+)@@/g, (_, n) => {
    const i = Number(n);
    return mathBlocks[i] || "";
  });

  return escaped;
}

/**
 * Render a "plain schema" field (question/options/explanation)
 * that might contain MathML.
 */
function SmartMathHtml({ value }) {
  if (value == null) return null;
  const html = toSafeHtmlPreserveMathML(value);
  return <span dangerouslySetInnerHTML={{ __html: html }} />;
}

// Minimal HTML renderer (for already-built HTML blocks you trust)
function RawHtml({ html }) {
  if (!html) return null;
  return <span dangerouslySetInnerHTML={{ __html: html }} />;
}

/**
 * Image resolver:
 * Always load from /data/images/<filename> (public/data/images/<filename>)
 */
const normalizeImagePath = (p) => {
  if (!p) return null;
  if (/^https?:\/\//i.test(p)) return p;
  const filename = p.split("/").pop()?.trim();
  if (!filename) return null;
  return `/data/images/${filename}`;
};

// ---------------------------
// Selected paper helpers
// ---------------------------
function readSelectedExamPaper() {
  try {
    const raw = localStorage.getItem("selectedExamPaper");
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? parsed : null;
  } catch {
    return null;
  }
}

function makePaperLabel(paper, fallbackSubject = "Mathematics") {
  if (!paper) return fallbackSubject;
  const exam = paper.exam || "";
  const subject = paper.subject || fallbackSubject;
  const year = paper.year || "";
  return [exam, subject, year].filter(Boolean).join(" • ");
}

function makeProgressKey(paper, fallbackSubject = "Mathematics") {
  if (!paper) return fallbackSubject;
  return [
    paper.exam || "UnknownExam",
    paper.subject || fallbackSubject,
    paper.year || "UnknownYear",
  ].join("|");
}

// ---- central resolver that never returns backups ----
const resolveDataFile = (selectedSubject) => {
  const normalize = (s = "") =>
    s.toLowerCase().replace(/[^a-z0-9]/g, "").replace(/(\d{4})\1$/, "$1");

  const key = normalize(selectedSubject);

  const storedFile = (localStorage.getItem("selectedFile") || "").trim();
  if (
    storedFile &&
    !/\.backup-\d+\.json$/i.test(storedFile) &&
    !/backup/i.test(storedFile)
  ) {
    return storedFile.replace(/\.backup-\d+\.json$/i, ".json");
  }
  if (
    storedFile &&
    (/\.backup-\d+\.json$/i.test(storedFile) || /backup/i.test(storedFile))
  ) {
    localStorage.removeItem("selectedFile");
  }

  const SUBJECT_FILE_MAP = {
    physicswaec2015: "Physics-waec-2015.json",
    physicswaec2016: "Physics-waec-2016.json",
    physicswaec2017: "Physics-waec-2017.json",
    physicswaec2018: "Physics-waec-2018.json",
    physicswaec2019: "Physics-waec-2019.json",
    physicswaec2020: "Physics-waec-2020.json",
    physicswaec2021: "Physics-waec-2021.json",
    physicswaec2022: "Physics-waec-2022.json",
    physicswaec2023: "Physics-waec-2023.json",
    physicswaec2024: "Physics-waec-2024.json",
  };
  if (SUBJECT_FILE_MAP[key]) return SUBJECT_FILE_MAP[key];

  const safe = (selectedSubject || "")
    .replace(/[^a-z0-9\- ]/gi, "")
    .trim()
    .replace(/\s+/g, "-");
  return `${safe}.json`;
};

// ---- shared validation rules
const BAD =
  /(Welcome to Myschool|Username|Sign in|Latest News|JAMB News|Buy Now|Enter Store|Whatsapp Groups|Project & Research Materials)/i;
const LETTERS = ["A", "B", "C", "D"];

// Normalize "answer" field
const normalizeAnswerLetter = (q) => {
  if (typeof q.answerIndex === "number") {
    const idx = q.answerIndex;
    return LETTERS[idx] ?? undefined;
  }
  const raw = (q.correctAnswer ?? q.answerLetter ?? q.answer ?? "").toString().trim();
  if (!raw) return undefined;
  const cleaned = raw
    .replace(/^option\s+/i, "")
    .replace(/^ans(wer)?:\s*/i, "");
  return cleaned.toUpperCase().match(/[ABCD]/)?.[0];
};

const isRenderableQuestion = (q, debug = false) => {
  if (!q || typeof q !== "object") return false;

  const ans = normalizeAnswerLetter(q);
  if (!ans || !LETTERS.includes(ans)) {
    if (debug) console.warn("Rejected: bad/missing answer", { q });
    return false;
  }

  // HTML schema
  if (q.questionHtml || q.optionsHtml) {
    if (q.questionHtml && BAD.test(q.questionHtml)) {
      if (debug) console.warn("Rejected: BAD in questionHtml", { q });
      return false;
    }
    if (!Array.isArray(q.optionsHtml) || q.optionsHtml.length < 4) {
      if (debug) console.warn("Rejected: optionsHtml missing/short", { q });
      return false;
    }
    for (let i = 0; i < 4; i++) {
      if (typeof q.optionsHtml[i] !== "string" || !q.optionsHtml[i].trim()) {
        if (debug) console.warn("Rejected: optionsHtml[" + i + "] empty", { q });
        return false;
      }
    }
    return true;
  }

  // Plain schema
  if (!q.question || BAD.test(q.question)) {
    if (debug) console.warn("Rejected: missing/bad plain question", { q });
    return false;
  }
  const opts = q.options || {};
  for (const L of LETTERS) {
    if (typeof opts[L] !== "string" || !opts[L].trim() || BAD.test(opts[L])) {
      if (debug) console.warn("Rejected: option missing/bad", L, { q });
      return false;
    }
  }
  return true;
};

export default function QuizPage({
  subject: subjectProp,
  selectedSubject: selectedSubjectProp,
  durationMinutes = DEFAULT_DURATION_MINUTES,
  setActivePage,
}) {
  const { updateProgress } = useProgress();
  const toast = useToast();

  const [questions, setQuestions] = useState([]);
  const [answers, setAnswers] = useState({});
  const [score, setScore] = useState(null);
  const [quizFinished, setQuizFinished] = useState(false);
  const [loading, setLoading] = useState(true);
  const [reviewMode, setReviewMode] = useState(false);
  const [timeLeft, setTimeLeft] = useState(durationMinutes * 60);
  const [selectedPaper, setSelectedPaper] = useState(() => readSelectedExamPaper());

  const [isFreeCapped, setIsFreeCapped] = useState(false);
  const [freeShownCount, setFreeShownCount] = useState(0);

  const [hasHistory, setHasHistory] = useState(() => {
    try {
      const list = JSON.parse(localStorage.getItem("attemptHistory") || "[]");
      return Array.isArray(list) && list.length > 0;
    } catch {
      return false;
    }
  });

  const [startTs, setStartTs] = useState(null);

  // refs
  const intervalRef = useRef(null);
  const submittingRef = useRef(false);
  const reservedKeyRef = useRef(null);

  // weekly charging state
  const chargedQuestionNumbersRef = useRef(new Set());
  const proRef = useRef(null);
  const devBypassRef = useRef(false);
  const allowedRef = useRef(0);

  // Partner code
  const [partnerCode, setPartnerCode] = useState(null);
  useEffect(() => setPartnerCode(readPartnerCookie()), []);

  // Re-read selected paper when localStorage changes in another tab/window
  useEffect(() => {
    const onStorage = (e) => {
      if (e.key === "attemptHistory") {
        try {
          const list = JSON.parse(e.newValue || "[]");
          setHasHistory(Array.isArray(list) && list.length > 0);
        } catch {
          setHasHistory(false);
        }
      }

      if (e.key === "selectedExamPaper") {
        setSelectedPaper(readSelectedExamPaper());
      }
    };

    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  // Also refresh selectedPaper on mount/render path in same tab if needed
  useEffect(() => {
    setSelectedPaper(readSelectedExamPaper());
  }, []);

  const selectedSubject =
    selectedPaper?.subject ||
    subjectProp ||
    selectedSubjectProp ||
    localStorage.getItem("selectedSubject") ||
    "Mathematics";

  const selectedExam = selectedPaper?.exam || null;
  const selectedYear = selectedPaper?.year || null;
  const selectedFile = selectedPaper?.file || null;

  const pageTitle = makePaperLabel(selectedPaper, selectedSubject);
  const progressKey = makeProgressKey(selectedPaper, selectedSubject);

  // ---------------------------
  // Load questions + weekly paywall
  // ---------------------------
  useEffect(() => {
    if (!selectedSubject && !selectedFile) return;

    setLoading(true);
    setIsFreeCapped(false);
    setFreeShownCount(0);
    setQuizFinished(false);
    setReviewMode(false);
    setAnswers({});
    setScore(null);

    chargedQuestionNumbersRef.current = new Set();
    proRef.current = null;
    allowedRef.current = 0;

    devBypassRef.current = isDevBypassOn();

    const file = selectedFile || resolveDataFile(selectedSubject);
    console.log("Fetching quiz file:", file, {
      selectedExam,
      selectedSubject,
      selectedYear,
    });

    fetch(`/data/${file}?v=${Date.now()}`, { cache: "no-store" })
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
      })
      .then(async (data) => {
        const raw = Array.isArray(data) ? data : data.questions || [];

        const cleaned = [];
        let rejected = 0;

        raw.forEach((q) => {
          const ok = isRenderableQuestion(q, rejected < 10);
          if (ok) {
            cleaned.push({
              ...q,
              exam: q.exam ?? selectedExam ?? null,
              subject: q.subject ?? selectedSubject ?? null,
              year: q.year ?? selectedYear ?? null,
              sourceFile: file,
              number: q.number ?? cleaned.length + 1,
            });
          } else {
            rejected++;
          }
        });

        let finalQuestions = cleaned;

        if (!finalQuestions.length && raw.length) {
          console.warn("No valid questions after strict filter. Applying soft fallback…");
          const soft = raw
            .filter((q) => {
              const ans = normalizeAnswerLetter(q);
              if (!ans) return false;
              if (
                q.optionsHtml &&
                Array.isArray(q.optionsHtml) &&
                q.optionsHtml.length >= 4
              ) {
                return true;
              }
              const o = q.options || {};
              return LETTERS.every((L) => typeof o[L] === "string" && o[L].trim());
            })
            .map((q, i) => ({
              ...q,
              exam: q.exam ?? selectedExam ?? null,
              subject: q.subject ?? selectedSubject ?? null,
              year: q.year ?? selectedYear ?? null,
              sourceFile: file,
              number: q.number ?? i + 1,
            }));

          finalQuestions = soft.length ? soft : [];
        }

        try {
          const pro = await isProUser();
          const devBypass = isDevBypassOn();
          proRef.current = pro;
          devBypassRef.current = devBypass;

          if (!pro && !devBypass) {
            const used = getUsedThisWeek();
            const remaining = Math.max(0, FREE_WEEKLY_QUESTION_LIMIT - used);

            if (remaining <= 0) {
              alert(
                `You have reached your free weekly limit of ${FREE_WEEKLY_QUESTION_LIMIT} questions.\n` +
                  `Please try again next week or upgrade for unlimited access.`
              );
              setQuestions([]);
              setQuizFinished(true);
              setLoading(false);
              toast?.info?.("Weekly limit reached. Upgrade for unlimited access.");
              return;
            }

            const allowed = Math.min(
              remaining,
              FREE_WEEKLY_QUESTION_LIMIT,
              finalQuestions.length
            );
            allowedRef.current = allowed;

            const weekKey = getISOWeekKey();
            const reserveKey = `${weekKey}|${file}|${selectedSubject}|${allowed}`;
            reservedKeyRef.current = reserveKey;

            setIsFreeCapped(true);
            setFreeShownCount(allowed);

            finalQuestions = finalQuestions.slice(0, allowed);
          } else {
            setIsFreeCapped(false);
            setFreeShownCount(0);
            allowedRef.current = finalQuestions.length;
          }
        } catch (e) {
          console.warn("Weekly cap check failed:", e);
          allowedRef.current = finalQuestions.length;
        }

        setQuestions(finalQuestions);
        setLoading(false);
      })
      .catch((err) => {
        console.error("❌ Failed to load subject:", err);
        setLoading(false);
      });
  }, [selectedFile, selectedSubject, selectedExam, selectedYear, toast]);

  // Timer + start timestamp
  useEffect(() => {
    if (!questions.length || quizFinished) return;

    setTimeLeft(durationMinutes * 60);
    setStartTs(Date.now());

    if (intervalRef.current) clearInterval(intervalRef.current);
    intervalRef.current = setInterval(() => {
      setTimeLeft((s) => {
        if (s <= 1) {
          clearInterval(intervalRef.current);
          intervalRef.current = null;
          handleSubmit(true);
          return 0;
        }
        return s - 1;
      });
    }, 1000);

    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
      intervalRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [questions, quizFinished, durationMinutes]);

  const safeQuestions = useMemo(
    () => questions.filter((q) => isRenderableQuestion(q, false)),
    [questions]
  );

  // Charge weekly usage on FIRST answer per question
  const handleOptionChange = (qNumber, optionLetter) => {
    if (quizFinished) return;

    if (!proRef.current && !devBypassRef.current) {
      const alreadyCharged = chargedQuestionNumbersRef.current.has(qNumber);

      if (!alreadyCharged) {
        const used = getUsedThisWeek();
        if (used >= FREE_WEEKLY_QUESTION_LIMIT) {
          toast?.info?.("Weekly limit reached. Upgrade for unlimited access.");
          alert(
            `You have reached your free weekly limit of ${FREE_WEEKLY_QUESTION_LIMIT} questions.\n` +
              `Please try again next week or upgrade for unlimited access.`
          );
          return;
        }

        incrementUsedThisWeek(1);
        chargedQuestionNumbersRef.current.add(qNumber);
      }
    }

    setAnswers((prev) => ({ ...prev, [qNumber]: optionLetter }));
  };

  const answeredCount = useMemo(() => Object.keys(answers).length, [answers]);
  const getCorrectLetter = (q) => normalizeAnswerLetter(q);

  const handleSubmit = async (auto = false) => {
    if (submittingRef.current) return;
    if (!questions.length || quizFinished) return;

    const minAnsweredRatio = 0.6;
    if (!auto && answeredCount < Math.ceil(questions.length * minAnsweredRatio)) {
      const unanswered = questions.length - answeredCount;
      const ok = confirm(
        `You have ${unanswered} unanswered out of ${questions.length}. Submit anyway?`
      );
      if (!ok) return;
    }

    submittingRef.current = true;

    let correct = 0;
    questions.forEach((q, idx) => {
      const num = q.number ?? idx + 1;
      const correctLetter = getCorrectLetter(q);
      if (answers[num] === correctLetter) correct++;
    });

    const finalScore = Math.round((correct / questions.length) * 100);
    setScore(finalScore);
    setQuizFinished(true);

    const timeTakenSeconds =
      startTs ? Math.max(0, Math.floor((Date.now() - startTs) / 1000)) : null;

    updateProgress(progressKey, finalScore);

    const attempt = {
      id: crypto?.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`,
      exam: selectedExam || null,
      subject: selectedSubject,
      year: selectedYear || null,
      file: selectedFile || resolveDataFile(selectedSubject),
      label: pageTitle,
      score: finalScore,
      answers,
      questions,
      timestamp: Date.now(),
      totalQuestions: questions.length,
      correctCount: correct,
      answeredCount,
      timeTakenSeconds,
      partnerCode: partnerCode || null,
      partnerAttribution: partnerCode
        ? { code: partnerCode, source: "cookie" }
        : null,
    };

    try {
      localStorage.setItem("lastAttempt", JSON.stringify(attempt));
    } catch {}

    try {
      const raw = localStorage.getItem("attemptHistory");
      const list = raw ? JSON.parse(raw) : [];
      list.push(attempt);
      localStorage.setItem("attemptHistory", JSON.stringify(list));
      setHasHistory(true);
      window.dispatchEvent(new Event("attemptHistoryUpdated"));
    } catch {}

    try {
      await saveAttemptToCloud(attempt);
      let currentProgress = {};
      try {
        currentProgress = JSON.parse(localStorage.getItem("progress") || "{}");
      } catch {}
      const nextProgress = { ...(currentProgress || {}), [progressKey]: finalScore };
      await saveProgressToCloud(nextProgress);
    } catch (err) {
      console.error("Cloud sync failed:", err);
    }

    if (auto) setReviewMode(true);
    submittingRef.current = false;
  };

  const handleRetake = () => {
    if (intervalRef.current) clearInterval(intervalRef.current);
    intervalRef.current = null;

    setAnswers({});
    setScore(null);
    setQuizFinished(false);
    setReviewMode(false);
    setTimeLeft(durationMinutes * 60);
    setStartTs(Date.now());
  };

  const mins = Math.floor(timeLeft / 60).toString().padStart(2, "0");
  const secs = (timeLeft % 60).toString().padStart(2, "0");

  if (loading) return <p>Loading {pageTitle} questions...</p>;

  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <div>
          <h2 className="text-2xl font-bold">📘 {pageTitle} Quiz</h2>
          {(selectedExam || selectedYear) && (
            <p className="text-sm text-gray-600 dark:text-gray-300 mt-1">
              {[
                selectedExam ? `Exam: ${selectedExam}` : null,
                selectedSubject ? `Subject: ${selectedSubject}` : null,
                selectedYear ? `Year: ${selectedYear}` : null,
              ]
                .filter(Boolean)
                .join(" • ")}
            </p>
          )}
        </div>

        {!quizFinished && (
          <div className="font-mono px-3 py-1 rounded bg-gray-200 dark:bg-gray-700">
            ⏱ {mins}:{secs}
          </div>
        )}
      </div>

      {isFreeCapped && safeQuestions.length > 0 && !quizFinished && (
        <div className="mb-3 p-2 rounded border border-amber-300 bg-amber-50 text-amber-900">
          Free tier: showing <b>{freeShownCount || safeQuestions.length}</b> question(s). Upgrade
          to unlock the full paper.
        </div>
      )}

      {safeQuestions.length === 0 ? (
        <p>No questions found for {pageTitle}.</p>
      ) : (
        <>
          {!quizFinished && (
            <div className="h-2 bg-gray-200 dark:bg-gray-700 rounded mb-4">
              <div
                className="h-2 bg-blue-600 rounded"
                style={{ width: `${(answeredCount / safeQuestions.length) * 100}%` }}
              />
            </div>
          )}

          {safeQuestions.map((q, idx) => {
            const isHtmlMode = !!(q.questionHtml || q.optionsHtml);
            const num = q.number ?? idx + 1;

            let optionPairs = [];
            if (isHtmlMode && Array.isArray(q.optionsHtml)) {
              optionPairs = q.optionsHtml.slice(0, 4).map((html, i) => [
                ["A", "B", "C", "D"][i],
                html,
              ]);
            } else if (q.options && typeof q.options === "object") {
              optionPairs = LETTERS.map((L) => [L, q.options[L]]);
            }

            const chosen = answers[num];
            const correctLetter = normalizeAnswerLetter(q);
            const isCorrect = chosen === correctLetter;

            return (
              <MathJax key={num ?? q.sourceUrl ?? Math.random()} dynamic>
                <QuestionCard
                  question={q}
                  num={num}
                  isHtmlMode={isHtmlMode}
                  optionPairs={optionPairs}
                  chosen={chosen}
                  correctLetter={correctLetter}
                  isCorrect={isCorrect}
                  reviewMode={reviewMode}
                  quizFinished={quizFinished}
                  onOptionChange={handleOptionChange}
                  SmartMathHtml={SmartMathHtml}
                  RawHtml={RawHtml}
                  normalizeImagePath={normalizeImagePath}
                />
              </MathJax>
            );
          })}

          {!quizFinished ? (
            <button
              onClick={() => handleSubmit(false)}
              className={`px-4 py-2 rounded text-white ${
                answeredCount > 0
                  ? "bg-blue-600 hover:bg-blue-700"
                  : "bg-blue-300 cursor-not-allowed"
              }`}
              disabled={answeredCount === 0}
              title={
                answeredCount === 0
                  ? "Answer at least one question to submit"
                  : "Submit your answers"
              }
            >
              Submit Quiz
            </button>
          ) : (
            <div className="mt-4 flex flex-wrap items-center gap-3">
              <p className="text-lg font-semibold text-green-600">
                ✅ You scored: {score}%
              </p>

              <button
                onClick={() => setReviewMode((v) => !v)}
                className="px-3 py-2 rounded bg-gray-200 dark:bg-gray-700 hover:bg-gray-300"
              >
                {reviewMode ? "Hide Explanations" : "Review Answers"}
              </button>

              <button
                onClick={handleRetake}
                className="px-3 py-2 rounded bg-blue-600 text-white hover:bg-blue-700"
              >
                Retake Quiz
              </button>

              <button
                onClick={() => setActivePage && setActivePage("Review Answers")}
                className="px-3 py-2 rounded bg-emerald-600 text-white hover:bg-emerald-700"
                title="View your full attempt with explanations"
              >
                Open Full Review
              </button>

              <button
                onClick={() => setActivePage && setActivePage("Attempt History")}
                className={`px-3 py-2 rounded text-white ${
                  hasHistory
                    ? "bg-indigo-600 hover:bg-indigo-700"
                    : "bg-indigo-300 cursor-not-allowed"
                }`}
                disabled={!hasHistory}
                title={hasHistory ? "See all your past attempts" : "No attempts yet"}
              >
                View History
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}