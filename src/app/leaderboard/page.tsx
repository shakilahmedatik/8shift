"use client";

import React, { useEffect, useState } from "react";
import { Trophy, Medal, Flame, Eye, EyeOff, Info } from "lucide-react";
import { useApp } from "@/context/AppContext";

interface LeaderboardEntry {
  rank: number;
  uid: string;
  displayName: string;
  photoURL?: string;
  defaultMode: "home" | "gym";
  completedWorkouts: number;
  totalCompletedSets: number;
  retestImprovementPct: number;
  currentWeek: number;
  score: number;
}

export default function LeaderboardPage() {
  const { firebaseUser, profile, updateProfile } = useApp();
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(true);

  async function fetchBoard() {
    setLoading(true);
    try {
      const res = await fetch("/api/leaderboard");
      if (res.ok) {
        const d = await res.json();
        setEntries(d.leaderboard || []);
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    let active = true;
    fetch("/api/leaderboard")
      .then((res) => (res.ok ? res.json() : null))
      .then((d) => {
        if (active && d) setEntries(d.leaderboard || []);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const showOnLeaderboard = profile?.showOnLeaderboard !== false;

  async function toggleVisibility() {
    if (!firebaseUser) return;
    await updateProfile({ showOnLeaderboard: !showOnLeaderboard });
    await fetchBoard();
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-black tracking-tight flex items-center gap-2">
            <Trophy className="w-6 h-6 text-amber-400" />
            8Shift Leaderboard
          </h1>
          <p className="text-xs text-zinc-400 mt-1">
            Ranked by overall 8-week transformation progress (max 1,000 pts).
          </p>
        </div>

        {firebaseUser && (
          <button
            onClick={toggleVisibility}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-zinc-700 bg-zinc-900 text-xs font-semibold hover:border-zinc-500 transition"
          >
            {showOnLeaderboard ? (
              <>
                <Eye className="w-3.5 h-3.5 text-lime-400" />
                <span>Visible on Board</span>
              </>
            ) : (
              <>
                <EyeOff className="w-3.5 h-3.5 text-zinc-400" />
                <span>Hidden</span>
              </>
            )}
          </button>
        )}
      </div>

      {/* Scoring Formula Card */}
      <div className="rounded-2xl border border-zinc-800 bg-[#131318] p-3.5 text-xs text-zinc-300 flex items-start gap-2.5">
        <Info className="w-4 h-4 text-[#FF4D2D] shrink-0 mt-0.5" />
        <div>
          <span className="font-bold text-white">How Score Works: </span>
          50% Workouts Completed (up to 500 pts for 32/32) + 25% Sets &amp; Warm-Up/Cool-Down
          Consistency (up to 250 pts) + 25% Week 1→8 Retest Improvement (up to 250 pts).
        </div>
      </div>

      {loading ? (
        <div className="space-y-2.5">
          {Array.from({ length: 5 }).map((_, i) => (
            <div
              key={i}
              className="h-16 rounded-2xl bg-zinc-900 animate-pulse border border-zinc-800"
            />
          ))}
        </div>
      ) : entries.length === 0 ? (
        <div className="rounded-2xl border border-zinc-800 bg-[#131318] p-8 text-center text-xs text-zinc-400">
          No athletes on the leaderboard yet. Complete your first workout to claim #1!
        </div>
      ) : (
        <div className="space-y-2.5">
          {entries.map((entry) => {
            const isMe = firebaseUser?.uid === entry.uid;
            const medalColor =
              entry.rank === 1
                ? "text-amber-400"
                : entry.rank === 2
                ? "text-zinc-300"
                : entry.rank === 3
                ? "text-amber-600"
                : "text-zinc-500";

            return (
              <div
                key={entry.uid}
                className={`rounded-2xl border p-3.5 flex items-center justify-between gap-3 ${
                  isMe
                    ? "border-[#FF4D2D] bg-[#FF4D2D]/10"
                    : "border-zinc-800 bg-[#131318]"
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className={`w-7 text-center font-black text-sm ${medalColor}`}>
                    {entry.rank <= 3 ? (
                      <Medal className="w-5 h-5 mx-auto" />
                    ) : (
                      `#${entry.rank}`
                    )}
                  </div>

                  {entry.photoURL ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={entry.photoURL}
                      alt={entry.displayName}
                      className="w-9 h-9 rounded-full border border-zinc-700 shrink-0"
                    />
                  ) : (
                    <div className="w-9 h-9 rounded-full bg-zinc-800 flex items-center justify-center text-xs font-black shrink-0">
                      {entry.displayName[0]?.toUpperCase()}
                    </div>
                  )}

                  <div className="min-w-0">
                    <div className="font-bold text-sm truncate flex items-center gap-1.5">
                      <span>{entry.displayName}</span>
                      {isMe && (
                        <span className="px-1.5 py-0.5 rounded bg-[#FF4D2D] text-[10px] font-black text-white">
                          YOU
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-zinc-400 flex flex-wrap gap-x-2">
                      <span>
                        W{entry.currentWeek} · {entry.defaultMode.toUpperCase()}
                      </span>
                      <span>
                        {entry.completedWorkouts}/32 workouts ·{" "}
                        {entry.totalCompletedSets} sets
                      </span>
                      {entry.retestImprovementPct > 0 && (
                        <span className="text-lime-400 font-semibold">
                          +{entry.retestImprovementPct}% retest
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="text-right shrink-0">
                  <div className="text-base font-black text-white flex items-center justify-end gap-1">
                    <Flame className="w-4 h-4 text-[#FF4D2D]" />
                    {entry.score}
                  </div>
                  <div className="text-[10px] text-zinc-500 font-semibold">
                    / 1000 pts
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
