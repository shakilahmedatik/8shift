import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { UserProfile } from "@/models/UserProfile";
import { WorkoutSessionLog } from "@/models/WorkoutSessionLog";
import { BenchmarkRetest } from "@/models/BenchmarkRetest";
import { DailyHabitLog } from "@/models/DailyHabitLog";
import { SYSTEM_PROGRAMS } from "@/lib/program-catalog";
import {
  enforceRateLimit,
  getCachedValue,
  setCachedValue,
} from "@/lib/security";
import { handleApiError } from "@/lib/api-utils";
import { RateLimitError } from "@/lib/security";

export interface LeaderboardEntry {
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

function getIsoWeekKey(dateStr: string): string {
  const d = new Date(dateStr + "T12:00:00Z");
  if (Number.isNaN(d.getTime())) return "unknown";
  const tmp = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
  const dayNum = tmp.getUTCDay() || 7;
  tmp.setUTCDate(tmp.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(tmp.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil((((tmp.getTime() - yearStart.getTime()) / 86400000) + 1) / 7);
  return `${tmp.getUTCFullYear()}-W${String(weekNo).padStart(2, "0")}`;
}

function computeWeeklyStreak(dates: string[], nowMs: number): number {
  const weekSet = new Set(dates.map(getIsoWeekKey).filter((k) => k !== "unknown"));
  if (weekSet.size === 0) return 0;

  let streak = 0;
  let cursor = new Date(nowMs);
  const curKey = getIsoWeekKey(cursor.toISOString().slice(0, 10));
  if (!weekSet.has(curKey)) {
    // Grace check: check previous week if current week isn't done yet
    cursor = new Date(nowMs - 7 * 86400000);
  }
  for (let i = 0; i < 52; i++) {
    const key = getIsoWeekKey(cursor.toISOString().slice(0, 10));
    if (!weekSet.has(key)) break;
    streak += 1;
    cursor = new Date(cursor.getTime() - 7 * 86400000);
  }
  return streak;
}

export async function GET(req: NextRequest) {
  try {
    await enforceRateLimit(req, {
      scope: "leaderboard:get",
      limit: 90,
      windowMs: 60_000,
    });

    if (!process.env.MONGODB_URI) {
      return NextResponse.json({
        leaderboard: [],
        challengeLeaderboard: [],
        consistencyLeaderboard: [],
      });
    }

    const stageParam = (req.nextUrl.searchParams.get("stage") || "all")
      .toLowerCase()
      .slice(0, 20);
    const boardParam = (req.nextUrl.searchParams.get("board") || "challenge")
      .toLowerCase()
      .slice(0, 20);

    const cacheKey = `leaderboard:${stageParam}:${boardParam}`;
    const cached = getCachedValue<Record<string, unknown>>(cacheKey);
    if (cached) {
      return NextResponse.json(cached, {
        headers: {
          "Cache-Control": "public, s-maxage=30, stale-while-revalidate=60",
        },
      });
    }

    await connectDB();

    const nowMs = Date.now();
    const cutoff30 = new Date(nowMs - 30 * 86400000).toISOString().slice(0, 10);
    const cutoff7 = new Date(nowMs - 7 * 86400000).toISOString().slice(0, 10);

    const userFilter: Record<string, unknown> = {
      isBanned: { $ne: true },
      showOnLeaderboard: { $ne: false },
    };
    if (["beginner", "intermediate", "advanced"].includes(stageParam)) {
      userFilter.experienceLevel = stageParam;
    }

    const [users, allSessions, benchmarks, recentHabits] = await Promise.all([
      UserProfile.find(userFilter)
        .select(
          "uid displayName photoURL defaultMode experienceLevel activeProgramKey startDate"
        )
        .lean(),
      WorkoutSessionLog.find({ completed: true })
        .select(
          "uid programKey week sessionDate warmupCompleted cooldownCompleted exercises"
        )
        .lean(),
      BenchmarkRetest.find({}).lean(),
      DailyHabitLog.find({ date: { $gte: cutoff30 } })
        .select("uid date proteinHits carbsPortioned waterLiters sleepHours steps")
        .lean(),
    ]);

    const programNameMap = new Map<string, string>(
      SYSTEM_PROGRAMS.map((p) => [p.key, p.name])
    );

    const challengeSessionsByUid = new Map<string, typeof allSessions>();
    const allSessionsByUid = new Map<string, typeof allSessions>();
    for (const s of allSessions) {
      const listAll = allSessionsByUid.get(s.uid) || [];
      listAll.push(s);
      allSessionsByUid.set(s.uid, listAll);

      const pKey = s.programKey || "transform8";
      if (
        pKey === "transform8" ||
        pKey === "transform8-beginner" ||
        pKey === "transform8-advanced"
      ) {
        const listChal = challengeSessionsByUid.get(s.uid) || [];
        listChal.push(s);
        challengeSessionsByUid.set(s.uid, listChal);
      }
    }

    const benchByUid = new Map<
      string,
      { week1?: (typeof benchmarks)[0]; week8?: (typeof benchmarks)[0] }
    >();
    for (const b of benchmarks) {
      const entry = benchByUid.get(b.uid) || {};
      if (b.stage === "week1") entry.week1 = b;
      if (b.stage === "week8") entry.week8 = b;
      benchByUid.set(b.uid, entry);
    }

    const habitDaysByUid = new Map<string, number>();
    for (const h of recentHabits) {
      const hits =
        (h.proteinHits ? 1 : 0) +
        (h.carbsPortioned ? 1 : 0) +
        (h.waterLiters >= 2 ? 1 : 0) +
        (h.sleepHours >= 7 ? 1 : 0);
      if (hits >= 3) {
        habitDaysByUid.set(h.uid, (habitDaysByUid.get(h.uid) || 0) + 1);
      }
    }

    const challengeUnsorted: Omit<LeaderboardEntry, "rank">[] = [];
    const consistencyUnsorted: Omit<LeaderboardEntry, "rank">[] = [];

    for (const u of users) {
      const exp = (u.experienceLevel || "beginner") as
        | "beginner"
        | "intermediate"
        | "advanced";
      const activeKey = u.activeProgramKey || "transform8";
      const activeName = programNameMap.get(activeKey) || activeKey;
      const habitScoreDays = habitDaysByUid.get(u.uid) || 0;

      // 1. TRANSFORM8 8-Week Challenge Board
      const chalSessions = challengeSessionsByUid.get(u.uid) || [];
      let chalSets = 0;
      let chalBonus = 0;
      let chalMaxWeek = 1;
      for (const s of chalSessions) {
        if (s.week > chalMaxWeek) chalMaxWeek = s.week;
        if (s.warmupCompleted) chalBonus += 1;
        if (s.cooldownCompleted) chalBonus += 1;
        for (const ex of s.exercises || []) {
          for (const st of ex.sets || []) {
            if (st.completed) chalSets += 1;
          }
        }
      }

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

      const completionScore = Math.round(
        (Math.min(32, chalSessions.length) / 32) * 500
      );
      const consistencyScore = Math.min(250, chalSets * 2 + chalBonus * 2);
      const retestScore = Math.min(250, Math.round(retestImprovementPct * 2.5));
      const challengeScore = completionScore + consistencyScore + retestScore;

      const userAllSessions = allSessionsByUid.get(u.uid) || [];
      const currentStreakWeeks = computeWeeklyStreak(
        userAllSessions.map((s) => s.sessionDate),
        nowMs
      );
      const weeklyWorkouts = userAllSessions.filter(
        (s) => s.sessionDate >= cutoff7
      ).length;

      challengeUnsorted.push({
        uid: u.uid,
        displayName: u.displayName || "Athlete",
        photoURL: u.photoURL,
        defaultMode: u.defaultMode || "home",
        experienceLevel: exp,
        activeProgramKey: activeKey,
        activeProgramName: activeName,
        completedWorkouts: chalSessions.length,
        totalCompletedSets: chalSets,
        retestImprovementPct,
        currentWeek: chalMaxWeek,
        weeklyWorkouts,
        currentStreakWeeks,
        habitScoreDays,
        score: challengeScore,
      });

      // 2. All-Tracks Weekly Consistency & Streak Board (max 1,000 pts)
      let allSets = 0;
      let allWarmupCooldown = 0;
      let maxWeekAll = 1;
      for (const s of userAllSessions) {
        if (s.week > maxWeekAll) maxWeekAll = s.week;
        if (s.warmupCompleted) allWarmupCooldown += 1;
        if (s.cooldownCompleted) allWarmupCooldown += 1;
        for (const ex of s.exercises || []) {
          for (const st of ex.sets || []) {
            if (st.completed && st.setType !== "warmup") allSets += 1;
          }
        }
      }
      // 400 pts streak (8+ wks = max), 300 pts recent cadence (last 30d workouts), 150 pts sets/warmup discipline, 150 pts habit days
      const sessionsLast30 = userAllSessions.filter(
        (s) => s.sessionDate >= cutoff30
      ).length;
      const streakPts = Math.min(400, currentStreakWeeks * 50);
      const cadencePts = Math.min(300, Math.round((Math.min(16, sessionsLast30) / 16) * 300));
      const disciplinePts = Math.min(150, allSets + allWarmupCooldown * 3);
      const habitPts = Math.min(150, Math.round((Math.min(20, habitScoreDays) / 20) * 150));
      const allScore = streakPts + cadencePts + disciplinePts + habitPts;

      consistencyUnsorted.push({
        uid: u.uid,
        displayName: u.displayName || "Athlete",
        photoURL: u.photoURL,
        defaultMode: u.defaultMode || "home",
        experienceLevel: exp,
        activeProgramKey: activeKey,
        activeProgramName: activeName,
        completedWorkouts: userAllSessions.length,
        totalCompletedSets: allSets,
        retestImprovementPct,
        currentWeek: maxWeekAll,
        weeklyWorkouts,
        currentStreakWeeks,
        habitScoreDays,
        score: allScore,
      });
    }

    const rankList = (list: Omit<LeaderboardEntry, "rank">[]): LeaderboardEntry[] =>
      [...list]
        .sort(
          (a, b) =>
            b.score - a.score ||
            b.currentStreakWeeks - a.currentStreakWeeks ||
            b.completedWorkouts - a.completedWorkouts ||
            b.totalCompletedSets - a.totalCompletedSets
        )
        .slice(0, 50)
        .map((e, idx) => ({ rank: idx + 1, ...e }));

    const challengeLeaderboard = rankList(challengeUnsorted);
    const consistencyLeaderboard = rankList(consistencyUnsorted);

    const payload = {
      leaderboard:
        boardParam === "consistency" ? consistencyLeaderboard : challengeLeaderboard,
      challengeLeaderboard,
      consistencyLeaderboard,
    };

    setCachedValue(cacheKey, payload, 30_000);

    return NextResponse.json(payload, {
      headers: {
        "Cache-Control": "public, s-maxage=30, stale-while-revalidate=60",
      },
    });
  } catch (err) {
    if (
      err &&
      typeof err === "object" &&
      "digest" in err &&
      (err as { digest?: string }).digest === "NEXT_PRERENDER_INTERRUPTED"
    ) {
      throw err;
    }
    if (err instanceof RateLimitError) {
      return handleApiError(err);
    }
    console.error("GET /api/leaderboard error:", err);
    return NextResponse.json({
      leaderboard: [],
      challengeLeaderboard: [],
      consistencyLeaderboard: [],
    });
  }
}
