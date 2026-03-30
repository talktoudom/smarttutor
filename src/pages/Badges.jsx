import React, { useMemo } from "react";
import { BADGE_DEFS, getUserBadges } from "../lib/badges.js";

export default function Badges() {
  const earned = useMemo(() => getUserBadges(), []);
  const earnedIds = new Set(earned.map((b) => b.id));

  const got = BADGE_DEFS.filter((b) => earnedIds.has(b.id));
  const locked = BADGE_DEFS.filter((b) => !earnedIds.has(b.id));

  return (
    <div className="p-4 md:p-6">
      <h1 className="text-2xl font-semibold">🏅 Badges</h1>
      <p className="text-sm text-gray-600 dark:text-gray-300">
        Earn badges as you study and improve your scores.
      </p>

      <section className="mt-6">
        <h2 className="text-lg font-semibold mb-3">Earned</h2>
        {got.length === 0 ? (
          <div className="rounded-xl border border-dashed p-6 text-center text-sm text-gray-600">
            No badges yet. Take quizzes to unlock your first badge!
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
            {got.map((b) => (
              <BadgeCard key={b.id} badge={b} earned />
            ))}
          </div>
        )}
      </section>

      <section className="mt-8">
        <h2 className="text-lg font-semibold mb-3">Locked</h2>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
          {locked.map((b) => (
            <BadgeCard key={b.id} badge={b} />
          ))}
        </div>
      </section>
    </div>
  );
}

function BadgeCard({ badge, earned = false }) {
  const color = earned ? badge.color : "bg-gray-100 text-gray-500";
  const when = badge.earnedAt ? new Date(badge.earnedAt).toLocaleString() : null;
  return (
    <div className={`rounded-xl border p-4 flex items-start gap-3 ${earned ? "border-transparent" : ""}`}>
      <div className={`w-12 h-12 flex items-center justify-center rounded-full text-2xl ${color}`}>
        {badge.icon || "🏅"}
      </div>
      <div>
        <div className="font-semibold leading-tight">{badge.name}</div>
        {earned ? (
          <div className="text-xs text-gray-600">Earned: {when}</div>
        ) : (
          <div className="text-xs text-gray-500">Locked</div>
        )}
      </div>
    </div>
  );
}
