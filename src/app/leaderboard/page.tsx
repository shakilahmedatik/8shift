"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Trophy, Medal, Flame, Eye, EyeOff, Info, CalendarCheck } from "lucide-react";
import { useApp } from "@/context/AppContext";

interface LeaderboardEntry {
  rank: number;
  uid: string;
  displayName: string;
  photoURL?: string;
  defaultMode: "home" | "gym";
  experienceLevel: "beginner" | "intermediate" | "advanced";
  activeProgramKey: string;
  activeProgramName: string;
  completedWorkouts: number;
  totalCompletedSets: number;
  retestImprovementPct: number;
  currentWeek: number;
  weeklyWorkouts: number;
  currentStreakWeeks: number;
  habitScoreDays: number;
  score: number;
}

type BoardTab = "challenge" | "consistency";
type StageCohort = "all" | "beginner" | "intermediate" | "advanced";

export default function LeaderboardPage() {
  const { firebaseUser, profile, updateProfile } = useApp();
  const [board, setBoard] = useState<BoardTab>("challenge");
  const [stage, setStage] = useState<StageCohort>("all");
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchBoard = useCallback(
    async (b: BoardTab, s: StageCohort) => {
      setLoading(true);
      try {
        const res = await fetch(
          `/api/leaderboard?board=${encodeURIComponent(b)}&stage=${encodeURIComponent(s)}`
        );
        if (res.ok) {
          const d = await res.json();
          setEntries(
            b === "consistency"
              ? d.consistencyLeaderboard || d.leaderboard || []
              : d.challengeLeaderboard || d.leaderboard || []
          );
        }
      } finally {
        setLoading(false);
      }
    },
    []
  );

  useEffect(() => {
    let active = true;
    fetch(
      `/api/leaderboard?board=${encodeURIComponent(board)}&stage=${encodeURIComponent(stage)}`
    )
      .then((res) => (res.ok ? res.json() : null))
      .then((d) => {
        if (!active || !d) return;
        setEntries(
          board === "consistency"
            ? d.consistencyLeaderboard || d.leaderboard || []
            : d.challengeLeaderboard || d.leaderboard || []
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [board, stage]);

  const showOnLeaderboard = profile?.showOnLeaderboard !== false;

  async function toggleVisibility() {
    if (!firebaseUser) return;
    await updateProfile({ showOnLeaderboard: !showOnLeaderboard });
    await fetchBoard(board, stage);
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-black tracking-tight flex items-center gap-2">
            <Trophy className="w-6 h-6 text-amber-400" />
            8Shift Cohort Ranks
          </h1>
          <p className="text-xs text-zinc-400 mt-1">
            Compete fairly within your experience stage across TRANSFORM8 Challenge or All-Track Streaks.
          </p>
        </div>

        {firebaseUser && (
          <button
            type="button"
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

      {/* Board Type & Experience Stage Filter */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-xl border border-zinc-800 bg-[#131318] p-1 gap-1">
          <button
            type="button"
            onClick={() => setBoard("challenge")}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition ${
              board === "challenge"
                ? "bg-[#FF4D2D] text-white"
                : "text-zinc-400 hover:text-zinc-200"
            }`}
          >
            <Trophy className="w-3.5 h-3.5" />
            TRANSFORM8 8-Week Challenge
          </button>
          <button
            type="button"
            onClick={() => setBoard("consistency")}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition ${
              board === "consistency"
                ? "bg-lime-400 text-zinc-950"
                : "text-zinc-400 hover:text-zinc-200"
            }`}
          >
            <CalendarCheck className="w-3.5 h-3.5" />
            Weekly Consistency &amp; Streaks
          </button>
        </div>

        <div className="inline-flex rounded-xl border border-zinc-800 bg-[#131318] p-1 gap-1">
          {(["all", "beginner", "intermediate", "advanced"] as const).map((cohort) => (
            <button
              key={cohort}
              type="button"
              onClick={() => setStage(cohort)}
              className={`px-2.5 py-1 rounded-lg text-xs font-bold capitalize transition ${
                stage === cohort
                  ? "bg-zinc-800 text-white"
                  : "text-zinc-400 hover:text-zinc-200"
              }`}
            >
              {cohort === "all" ? "All Stages" : cohort}
            </button>
          ))}
        </div>
      </div>

      {/* Scoring Formula Card */}
      <div className="rounded-2xl border border-zinc-800 bg-[#131318] p-3.5 text-xs text-zinc-300 flex items-start gap-2.5">
        <Info className="w-4 h-4 text-[#FF4D2D] shrink-0 mt-0.5" />
        {board === "challenge" ? (
          <div>
            <span className="font-bold text-white">TRANSFORM8 Challenge (max 1,000 pts): </span>
            50% Workouts Completed (32/32 across Beginner/Classic/Advanced tracks) + 25% Sets &amp; Warm-Up/Cool-Down
            Consistency + 25% Week 1 → Week 8 Retest Improvement.
          </div>
        ) : (
          <div>
            <span className="font-bold text-white">Weekly Consistency &amp; Streak Board (max 1,000 pts): </span>
            40% Consecutive Weekly Streak (up to 8+ weeks) + 30% Active 30-Day Cadence across ANY split +
            15% Working Sets &amp; Warm-Up Discipline + 15% Daily Habit Compliance.
          </div>
        )}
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
          No athletes in this stage cohort yet. Complete a workout to claim #1!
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
                    <div className="font-bold text-sm truncate flex flex-wrap items-center gap-1.5">
                      <span>{entry.displayName}</span>
                      <span className="px-1.5 py-0.5 rounded bg-zinc-800 text-zinc-300 text-[10px] font-bold capitalize">
                        {entry.experienceLevel}
                      </span>
                      {entry.currentStreakWeeks > 0 && (
                        <span className="px-1.5 py-0.5 rounded bg-lime-400/15 text-lime-300 text-[10px] font-bold">
                          {entry.currentStreakWeeks}w streak
                        </span>
                      )}
                      {isMe && (
                        <span className="px-1.5 py-0.5 rounded bg-[#FF4D2D] text-[10px] font-black text-white">
                          YOU
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-zinc-400 flex flex-wrap gap-x-2">
                      <span>{entry.activeProgramName}</span>
                      <span>· W{entry.currentWeek}</span>
                      <span>· {entry.defaultMode.toUpperCase()}</span>
                      <span>
                        · {entry.completedWorkouts} workouts · {entry.totalCompletedSets} sets
                      </span>
                      {entry.retestImprovementPct > 0 && (
                        <span className="text-lime-400 font-semibold">
                          +{entry.retestImprovementPct}% retest
                        </span>
                      )}
                      {entry.habitScoreDays > 0 && (
                        <span className="text-sky-400 font-semibold">
                          {entry.habitScoreDays}d habits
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
