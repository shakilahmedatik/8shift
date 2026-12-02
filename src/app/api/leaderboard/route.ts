import { NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { UserProfile } from "@/models/UserProfile";
import { WorkoutSessionLog } from "@/models/WorkoutSessionLog";
import { BenchmarkRetest } from "@/models/BenchmarkRetest";

export interface LeaderboardEntry {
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

export async function GET() {
  try {
    if (!process.env.MONGODB_URI) {
      return NextResponse.json({ leaderboard: [] });
    }

    await connectDB();

    const [users, sessions, benchmarks] = await Promise.all([
      UserProfile.find({
        isBanned: { $ne: true },
        showOnLeaderboard: { $ne: false },
      })
        .select("uid displayName photoURL defaultMode startDate")
        .lean(),
      WorkoutSessionLog.find({
        completed: true,
        $or: [
          { programKey: { $in: ["transform8", "transform8-beginner", "transform8-advanced"] } },
          { programKey: { $exists: false } },
        ],
      })
        .select("uid week warmupCompleted cooldownCompleted exercises")
        .lean(),
      BenchmarkRetest.find({}).lean(),
    ]);

    const sessionsByUid = new Map<string, typeof sessions>();
    for (const s of sessions) {
      const list = sessionsByUid.get(s.uid) || [];
      list.push(s);
      sessionsByUid.set(s.uid, list);
    }

    const benchByUid = new Map<string, { week1?: (typeof benchmarks)[0]; week8?: (typeof benchmarks)[0] }>();
    for (const b of benchmarks) {
      const entry = benchByUid.get(b.uid) || {};
      if (b.stage === "week1") entry.week1 = b;
      if (b.stage === "week8") entry.week8 = b;
      benchByUid.set(b.uid, entry);
    }

    const entries: Omit<LeaderboardEntry, "rank">[] = users.map((u) => {
      const userSessions = sessionsByUid.get(u.uid) || [];
      const completedWorkouts = userSessions.length;

      let totalCompletedSets = 0;
      let bonus = 0;
      let maxWeek = 1;

      for (const s of userSessions) {
        if (s.week > maxWeek) maxWeek = s.week;
        if (s.warmupCompleted) bonus += 1;
        if (s.cooldownCompleted) bonus += 1;
        for (const ex of s.exercises || []) {
          for (const st of ex.sets || []) {
            if (st.completed) totalCompletedSets += 1;
          }
        }
      }

      // Completion: max 500 pts
      const completionScore = Math.round(
        (Math.min(32, completedWorkouts) / 32) * 500
      );

      // Consistency & sets: max 250 pts
      const consistencyScore = Math.min(250, totalCompletedSets * 2 + bonus * 2);

      // Retest improvement: max 250 pts
      const b = benchByUid.get(u.uid);
      let retestImprovementPct = 0;
      if (b?.week1 && b?.week8) {
        const pairs: [number | undefined, number | undefined][] = [
          [b.week1.pushups60s, b.week8.pushups60s],
          [b.week1.squats60s, b.week8.squats60s],
          [b.week1.plankMaxSec, b.week8.plankMaxSec],
          [b.week1.row8rmKg, b.week8.row8rmKg],
        ];
        const pcts: number[] = [];
        for (const [v1, v8] of pairs) {
          if (typeof v1 === "number" && v1 > 0 && typeof v8 === "number") {
            pcts.push(Math.max(0, ((v8 - v1) / v1) * 100));
          }
        }
        if (pcts.length > 0) {
          retestImprovementPct = Math.round(
            pcts.reduce((sum, x) => sum + x, 0) / pcts.length
          );
        }
      }
      const retestScore = Math.min(250, Math.round(retestImprovementPct * 2.5));

      const score = completionScore + consistencyScore + retestScore;

      return {
        uid: u.uid,
        displayName: u.displayName || "Athlete",
        photoURL: u.photoURL,
        defaultMode: u.defaultMode || "home",
        completedWorkouts,
        totalCompletedSets,
        retestImprovementPct,
        currentWeek: maxWeek,
        score,
      };
    });

    entries.sort(
      (a, b) =>
        b.score - a.score ||
        b.completedWorkouts - a.completedWorkouts ||
        b.totalCompletedSets - a.totalCompletedSets
    );

    const leaderboard: LeaderboardEntry[] = entries.slice(0, 50).map((e, idx) => ({
      rank: idx + 1,
      ...e,
    }));

    return NextResponse.json({ leaderboard });
  } catch (err) {
    console.error("GET /api/leaderboard error:", err);
    return NextResponse.json({ leaderboard: [] });
  }
}
