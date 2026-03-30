// src/lib/badges.js

/** LocalStorage keys */
const ATTEMPTS_KEYS = ["smarttutor_scores", "st_local_scores"];
const BADGES_KEY = "smarttutor_badges";

/** Badge definitions (add more anytime) */
export const BADGE_DEFS = [
  {
    id: "first_quiz",
    name: "First Quiz",
    icon: "🎉",
    color: "bg-green-100 text-green-800",
    test: (attempt, ctx) => ctx.totalAttempts >= 1, // after save
  },
  {
    id: "five_attempts",
    name: "Getting Serious (5)",
    icon: "💪",
    color: "bg-blue-100 text-blue-800",
    test: (attempt, ctx) => ctx.totalAttempts >= 5,
  },
  {
    id: "ten_attempts",
    name: "Dedicated (10)",
    icon: "🔥",
    color: "bg-orange-100 text-orange-800",
    test: (attempt, ctx) => ctx.totalAttempts >= 10,
  },
  {
    id: "eighty_plus",
    name: "High Flyer (≥80%)",
    icon: "🚀",
    color: "bg-purple-100 text-purple-800",
    test: (attempt) => Number(attempt.percentage) >= 80,
  },
  {
    id: "perfect_score",
    name: "Perfect 100%",
    icon: "🌟",
    color: "bg-yellow-100 text-yellow-800",
    test: (attempt) => Math.round(Number(attempt.percentage)) === 100,
  },
  {
    id: "subject_specialist",
    name: "Subject Specialist",
    icon: "🧠",
    color: "bg-cyan-100 text-cyan-800",
    // ≥3 attempts in this subject with ≥80%
    test: (attempt, ctx) => {
      const arr = (ctx.bySubject[attempt.subject] || []).filter(
        (a) => Number(a.percentage) >= 80
      );
      return arr.length >= 3;
    },
  },
  {
    id: "weekly_warrior",
    name: "Weekly Warrior",
    icon: "📆",
    color: "bg-indigo-100 text-indigo-800",
    // ≥5 attempts in last 7 days
    test: (_attempt, ctx) => ctx.last7Count >= 5,
  },
  {
    id: "comeback",
    name: "Comeback (+15)",
    icon: "⏫",
    color: "bg-rose-100 text-rose-800",
    // Improved ≥15 points vs previous attempt (any subject)
    test: (attempt, ctx) => {
      const prev = ctx.allSorted[ctx.allSorted.length - 2];
      if (!prev) return false;
      return Number(attempt.percentage) - Number(prev.percentage) >= 15;
    },
  },
  {
    id: "early_bird",
    name: "Early Bird",
    icon: "🌅",
    color: "bg-teal-100 text-teal-800",
    // Attempt between 5:00 and 7:00 local time
    test: (attempt) => {
      const d = new Date(attempt.createdAt);
      const h = d.getHours();
      return h >= 5 && h < 7;
    },
  },
  {
    id: "night_owl",
    name: "Night Owl",
    icon: "🌙",
    color: "bg-slate-100 text-slate-800",
    // Attempt between 00:00 and 05:00
    test: (attempt) => {
      const d = new Date(attempt.createdAt);
      const h = d.getHours();
      return h >= 0 && h < 5;
    },
  },
];

/** Public API */

// Award any new badges triggered by the latest attempt.
// Returns an array of badges just earned.
export function awardBadges(latestAttempt) {
  const attempts = readAttempts(); // includes latest, since you call this AFTER saving
  if (!attempts.length) return [];

  const earned = readBadges();
  const earnedIds = new Set(earned.map((b) => b.id));

  const ctx = buildContext(attempts);
  const newOnes = BADGE_DEFS.filter((def) => {
    if (earnedIds.has(def.id)) return false;
    try {
      return !!def.test(latestAttempt, ctx);
    } catch {
      return false;
    }
  }).map((def) => ({
    id: def.id,
    name: def.name,
    icon: def.icon,
    color: def.color,
    earnedAt: new Date().toISOString(),
    meta: {
      subject: latestAttempt.subject,
      percentage: latestAttempt.percentage,
    },
  }));

  if (newOnes.length) {
    const updated = [...earned, ...newOnes];
    localStorage.setItem(BADGES_KEY, JSON.stringify(updated));
  }
  return newOnes;
}

// Read all user badges
export function getUserBadges() {
  return readBadges();
}

/** Internal helpers */

function readAttempts() {
  try {
    const all = ATTEMPTS_KEYS.flatMap((k) =>
      JSON.parse(localStorage.getItem(k) || "[]")
    );
    return all
      .map(normalizeAttempt)
      .filter(Boolean)
      .sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
  } catch {
    return [];
  }
}

function normalizeAttempt(r) {
  try {
    const total =
      parseInt(r.total, 10) ||
      parseInt(r.questionsCount, 10) ||
      0;
    const correct = parseInt(r.correct, 10) || 0;
    const percentage =
      Number.isFinite(r.percentage) ? r.percentage :
      total > 0 ? (correct / total) * 100 :
      Number(r.scorePercent) || 0;

    return {
      id: r.id || String(Date.now() + Math.random()),
      subject: r.subject || r.selectedSubject || "—",
      total,
      correct,
      percentage,
      createdAt: r.createdAt || new Date().toISOString(),
      displayName: r.displayName || "You",
    };
  } catch {
    return null;
  }
}

function buildContext(attempts) {
  const allSorted = attempts; // already oldest->newest
  const bySubject = {};
  const now = Date.now();
  let last7Count = 0;

  for (const a of attempts) {
    if (!bySubject[a.subject]) bySubject[a.subject] = [];
    bySubject[a.subject].push(a);
    if (a.createdAt && now - new Date(a.createdAt).getTime() <= 7 * 24 * 60 * 60 * 1000) {
      last7Count++;
    }
  }
  return {
    totalAttempts: attempts.length,
    bySubject,
    last7Count,
    allSorted,
  };
}

function readBadges() {
  try {
    return JSON.parse(localStorage.getItem(BADGES_KEY) || "[]");
  } catch {
    return [];
  }
}
