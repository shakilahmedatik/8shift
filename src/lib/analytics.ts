import { estimateOneRepMax } from "@/lib/units";
import { canonicalizeExerciseSlug } from "@/lib/asset-taxonomy";
import type { IProgramDay } from "@/models/ProgramTemplate";
import type { ExperienceLevel } from "@/models/UserProfile";
import type { GuestHabitEntry, SetType, MetricType } from "@/lib/offline-store";

export interface AnalyticsSessionInput {
  programKey?: string;
  cycleNumber?: number;
  week: number;
  dayId: string;
  mode?: "home" | "gym";
  sessionDate: string;
  durationMinutes?: number;
  sessionRpe?: number;
  warmupCompleted?: boolean;
  cooldownCompleted?: boolean;
  completed?: boolean;
  exercises?: {
    exerciseId: string;
    exerciseName: string;
    metricType?: MetricType | string;
    sets?: {
      setNumber: number;
      setType?: SetType | string;
      weightKg: number;
      reps: number;
      durationSec?: number;
      distanceM?: number;
      rpe?: number;
      completed?: boolean;
    }[];
  }[];
}

export const STAGE_VOLUME_LANDMARKS: Record<
  ExperienceLevel,
  { mev: number; mavLow: number; mavHigh: number; mrv: number; label: string }
> = {
  beginner: {
    mev: 6,
    mavLow: 8,
    mavHigh: 12,
    mrv: 14,
    label: "Beginner (6–12 sets/wk per muscle)",
  },
  intermediate: {
    mev: 8,
    mavLow: 10,
    mavHigh: 16,
    mrv: 20,
    label: "Intermediate (10–16 sets/wk per muscle)",
  },
  advanced: {
    mev: 10,
    mavLow: 12,
    mavHigh: 20,
    mrv: 24,
    label: "Advanced (12–20 sets/wk per muscle)",
  },
};

export const CORE_MUSCLES = [
  "Chest",
  "Lats & Back",
  "Shoulders",
  "Quads",
  "Hamstrings",
  "Glutes",
  "Calves",
  "Biceps",
  "Triceps",
  "Abs & Core",
] as const;

export type MuscleGroup = (typeof CORE_MUSCLES)[number];

export function mapMuscleToLibraryFilter(muscle: MuscleGroup): {
  bodyPart: string;
  muscleQuery: string;
} {
  switch (muscle) {
    case "Chest":
      return { bodyPart: "Chest", muscleQuery: "Chest" };
    case "Lats & Back":
      return { bodyPart: "Back", muscleQuery: "Back" };
    case "Shoulders":
      return { bodyPart: "Shoulders", muscleQuery: "Shoulders" };
    case "Biceps":
      return { bodyPart: "Arms", muscleQuery: "Biceps" };
    case "Triceps":
      return { bodyPart: "Arms", muscleQuery: "Triceps" };
    case "Quads":
      return { bodyPart: "Legs", muscleQuery: "Quads" };
    case "Hamstrings":
      return { bodyPart: "Legs", muscleQuery: "Hamstrings" };
    case "Glutes":
      return { bodyPart: "Legs", muscleQuery: "Glutes" };
    case "Calves":
      return { bodyPart: "Legs", muscleQuery: "Calves" };
    case "Abs & Core":
      return { bodyPart: "Abs", muscleQuery: "Core" };
  }
}

export function emptyMuscleRecord(): Record<MuscleGroup, number> {
  return {
    Chest: 0,
    "Lats & Back": 0,
    Shoulders: 0,
    Quads: 0,
    Hamstrings: 0,
    Glutes: 0,
    Calves: 0,
    Biceps: 0,
    Triceps: 0,
    "Abs & Core": 0,
  };
}

export interface ReadinessAlert {
  level: "optimal" | "caution" | "deload";
  title: string;
  detail: string;
  reasons: string[];
}

export interface MuscleVolumeBar {
  muscle: MuscleGroup;
  latestWeekSets: number;
  avgWeeklySets: number;
  mev: number;
  mavLow: number;
  mavHigh: number;
  mrv: number;
  zone: "under" | "optimal" | "high";
}

export interface E1rmPoint {
  date: string;
  week: number;
  e1rmKg: number;
  topWeightKg: number;
  topReps: number;
}

export interface ExerciseE1rmSeries {
  exerciseId: string;
  exerciseName: string;
  points: E1rmPoint[];
  startKg: number;
  latestKg: number;
  peakKg: number;
  deltaPct: number;
}

export interface SessionTrendPoint {
  date: string;
  label: string;
  dayId: string;
  week: number;
  durationMinutes: number;
  avgRpe: number;
  tonnageKg: number;
  hardSets: number;
}

export interface HeatmapCell {
  date: string;
  dayLabel: string;
  workouts: number;
  hardSets: number;
  habitHits: number;
  level: 0 | 1 | 2 | 3 | 4;
}

export interface ProAnalyticsSummary {
  latestWeek: number;
  landmarkLabel: string;
  weeklyMuscleVolume: MuscleVolumeBar[];
  e1rmList: ExerciseE1rmSeries[];
  sessionTrends: SessionTrendPoint[];
  heatmap: HeatmapCell[];
  readinessAlert: ReadinessAlert;
  overview: {
    totalWorkouts: number;
    totalHardSets: number;
    totalTonnageKg: number;
    avgDurationMin: number;
    avgRpe: number;
    currentWeeklyStreak: number;
    bestWeeklyStreak: number;
    habitAdherence7dPct: number;
  };
}

export function inferMuscleGroup(
  exerciseId: string,
  exerciseName: string,
  dayMap: Map<string, string>,
  fallbackBodyPart?: string
): MuscleGroup {
  const nameText = exerciseName.toLowerCase();
  const idText = exerciseId.toLowerCase();
  const combined = `${idText} ${nameText}`;

  // 1. High-specificity sub-muscle signals first
  if (/\b(tricep|pushdown|skull|overhead extension|close[- ]grip|dip)\b/.test(combined) && !/chest dip/.test(combined)) {
    if (!/\b(barbell|bench)\b/.test(nameText) || /close|skull|extension|tricep/.test(nameText)) {
      return "Triceps";
    }
  }
  if (/\b(bicep|hammer curl|preacher|concentration|ez[- ]bar curl|dumbbell curl|barbell curl|cable curl|incline curl)\b/.test(combined)) {
    return "Biceps";
  }
  if (/\b(calf|calves|tibialis|seated raise|standing raise)\b/.test(combined) && !/lateral|front/.test(combined)) {
    return "Calves";
  }
  if (/\b(hamstring|leg curl|romanian|\brdl\b|stiff[- ]leg|good morning|nordic)\b/.test(combined)) {
    return "Hamstrings";
  }
  if (/\b(glute|hip thrust|glute bridge|bridge|clamshell|abduction|donkey kick|pull[- ]through)\b/.test(combined)) {
    return "Glutes";
  }
  if (/\b(squat|quad|leg extension|leg press|lunge|split squat|bulgarian|step[- ]up|wall sit|hack squat|sissy)\b/.test(combined)) {
    return "Quads";
  }
  if (/\b(bench|push[- ]up|pushup|push up|pec|chest|fly|flye|crossover|cable cross)\b/.test(combined) && !/rear delt|reverse|shoulder press/.test(combined)) {
    return "Chest";
  }
  if (/\b(shoulder|overhead press|\bohp\b|arnold|military press|z[- ]press|lateral raise|front raise|rear delt|reverse fly|face pull|pike|upright row|band pull[- ]apart)\b/.test(combined)) {
    return "Shoulders";
  }
  if (/\b(row|pulldown|pull[- ]up|pullup|chin[- ]up|chinup|lat |deadlift|rack pull|pullover|shrug|superman|back extension)\b/.test(combined)) {
    return "Lats & Back";
  }
  if (/\b(crunch|plank|sit[- ]up|situp|ab wheel|rollout|twist|leg raise|mountain climber|flutter|hollow|pallof|v[- ]up|dead bug)\b/.test(combined)) {
    return "Abs & Core";
  }

  // 2. Fallback to mapped bodyPart or explicit fallbackBodyPart
  const mapped =
    dayMap.get(idText) ||
    dayMap.get(nameText) ||
    fallbackBodyPart;
  if (mapped) {
    const m = mapped.toLowerCase();
    if (m.includes("chest") || m.includes("pec")) return "Chest";
    if (m.includes("back") || m.includes("lat") || m.includes("trap")) return "Lats & Back";
    if (m.includes("shoulder") || m.includes("delt")) return "Shoulders";
    if (m.includes("hamstring")) return "Hamstrings";
    if (m.includes("glute")) return "Glutes";
    if (m.includes("calf") || m.includes("calves")) return "Calves";
    if (m.includes("quad") || m.includes("leg")) return "Quads";
    if (m.includes("tricep")) return "Triceps";
    if (m.includes("bicep") || m.includes("arm") || m.includes("forearm")) return "Biceps";
    if (m.includes("ab") || m.includes("core") || m.includes("oblique") || m.includes("cardio") || m.includes("conditioning")) {
      return "Abs & Core";
    }
  }

  return "Abs & Core";
}

export function evaluateReadinessAlert(params: {
  weeklyMuscleVolume?: MuscleVolumeBar[];
  sessionTrends?: SessionTrendPoint[];
  habits?: GuestHabitEntry[];
  nowMs?: number;
}): ReadinessAlert {
  const { weeklyMuscleVolume = [], sessionTrends = [], habits = [], nowMs = Date.now() } = params;
  const reasons: string[] = [];

  const recentWindowDates = new Set(
    Array.from({ length: 4 }, (_, i) =>
      new Date(nowMs - i * 86400000).toISOString().slice(0, 10)
    )
  );
  const recentHabits = habits.filter((h) => recentWindowDates.has(h.date));
  const lowSleepDays = recentHabits.filter(
    (h) => h.sleepHours > 0 && h.sleepHours < 6
  ).length;
  const lowWaterDays = recentHabits.filter(
    (h) => h.waterLiters > 0 && h.waterLiters < 1.5
  ).length;

  const highVolMuscles = weeklyMuscleVolume.filter((m) => m.zone === "high");
  const recentHighRpeCount = sessionTrends
    .slice(-3)
    .filter((s) => s.avgRpe >= 9).length;

  if (highVolMuscles.length > 0) {
    reasons.push(
      `Above MRV: ${highVolMuscles.map((m) => `${m.muscle} (${m.latestWeekSets}/${m.mrv})`).join(", ")}`
    );
  }
  if (lowSleepDays > 0) {
    reasons.push(`${lowSleepDays} recent night${lowSleepDays > 1 ? "s" : ""} under 6h sleep`);
  }
  if (lowWaterDays > 0) {
    reasons.push(`${lowWaterDays} recent day${lowWaterDays > 1 ? "s" : ""} under 1.5L water`);
  }
  if (recentHighRpeCount >= 2) {
    reasons.push(`${recentHighRpeCount} recent sessions at RPE 9+`);
  }

  if (
    (highVolMuscles.length > 0 && (lowSleepDays >= 1 || recentHighRpeCount >= 2)) ||
    (lowSleepDays >= 2 && recentHighRpeCount >= 2)
  ) {
    return {
      level: "deload",
      title: "Deload or Recovery Day Recommended",
      detail:
        "Weekly volume is pushing past MRV alongside elevated RPE or short sleep. Trim volume ~40% today or swap in Mobility.",
      reasons,
    };
  }

  if (
    highVolMuscles.length > 0 ||
    lowSleepDays >= 2 ||
    lowWaterDays >= 2 ||
    recentHighRpeCount >= 3
  ) {
    return {
      level: "caution",
      title: "Manage Fatigue & Hydration",
      detail:
        "Trim 1 working set on overworked muscles or keep today at RPE 7 while prioritizing sleep and fluids.",
      reasons,
    };
  }

  return {
    level: "optimal",
    title: "Readiness Primed",
    detail: "Recovery habits, weekly hard sets, and RPE fatigue look balanced for progression.",
    reasons,
  };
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

export function computeProAnalytics(params: {
  sessions: AnalyticsSessionInput[];
  experienceLevel: ExperienceLevel;
  programDays?: IProgramDay[];
  habits?: GuestHabitEntry[];
  nowMs: number;
}): ProAnalyticsSummary {
  const { sessions, experienceLevel, programDays = [], habits = [], nowMs } = params;
  const completedSessions = [...sessions]
    .filter((s) => s.completed !== false)
    .sort((a, b) => a.sessionDate.localeCompare(b.sessionDate) || a.week - b.week);

  const dayMap = new Map<string, string>();
  for (const d of programDays) {
    for (const ex of d.exercises || []) {
      dayMap.set(ex.exerciseId.toLowerCase(), ex.bodyPart);
      dayMap.set(ex.homeName.toLowerCase(), ex.bodyPart);
      dayMap.set(ex.gymName.toLowerCase(), ex.bodyPart);
    }
  }

  const landmark = STAGE_VOLUME_LANDMARKS[experienceLevel] || STAGE_VOLUME_LANDMARKS.intermediate;

  const latestWeek =
    completedSessions.length > 0
      ? Math.max(...completedSessions.map((s) => s.week || 1))
      : 1;

  // Muscle volume per week
  const weekMuscleSets = new Map<number, Record<MuscleGroup, number>>();
  const ensureWeek = (wk: number) => {
    let rec = weekMuscleSets.get(wk);
    if (!rec) {
      rec = emptyMuscleRecord();
      weekMuscleSets.set(wk, rec);
    }
    return rec;
  };

  // e1RM tracking
  const e1rmMap = new Map<string, { name: string; points: E1rmPoint[] }>();
  const sessionTrends: SessionTrendPoint[] = [];

  let totalHardSets = 0;
  let totalTonnageKg = 0;
  let durationSum = 0;
  let durationCount = 0;
  let rpeSum = 0;
  let rpeCount = 0;

  const dailyActivity = new Map<string, { workouts: number; hardSets: number }>();

  for (const s of completedSessions) {
    const wkMap = ensureWeek(s.week || 1);
    let sessionTonnage = 0;
    let sessionHardSets = 0;
    const sessionSetRpes: number[] = [];

    for (const ex of s.exercises || []) {
      const muscle = inferMuscleGroup(ex.exerciseId, ex.exerciseName, dayMap);
      const hardSets = (ex.sets || []).filter(
        (st) => st.completed !== false && st.setType !== "warmup"
      );

      if (hardSets.length > 0) {
        wkMap[muscle] += hardSets.length;
        sessionHardSets += hardSets.length;
        totalHardSets += hardSets.length;
      }

      let bestE1rm = 0;
      let bestWeight = 0;
      let bestReps = 0;

      for (const st of hardSets) {
        const w = Number(st.weightKg) || 0;
        const r = Number(st.reps) || 0;
        if (w > 0 && r > 0) {
          sessionTonnage += w * r;
          const e1rm = estimateOneRepMax(w, r);
          if (e1rm > bestE1rm) {
            bestE1rm = e1rm;
            bestWeight = w;
            bestReps = r;
          }
        }
        if (typeof st.rpe === "number" && st.rpe > 0) {
          sessionSetRpes.push(st.rpe);
        }
      }

      if (bestE1rm > 0) {
        const canonicalKey =
          canonicalizeExerciseSlug(ex.exerciseName) || ex.exerciseId.toLowerCase();
        const entry = e1rmMap.get(canonicalKey) || {
          name: ex.exerciseName,
          points: [],
        };
        entry.name = ex.exerciseName;
        entry.points.push({
          date: s.sessionDate,
          week: s.week,
          e1rmKg: bestE1rm,
          topWeightKg: bestWeight,
          topReps: bestReps,
        });
        e1rmMap.set(canonicalKey, entry);
      }
    }

    totalTonnageKg += Math.round(sessionTonnage);

    const avgRpe =
      typeof s.sessionRpe === "number" && s.sessionRpe > 0
        ? s.sessionRpe
        : sessionSetRpes.length > 0
        ? Math.round(
            (sessionSetRpes.reduce((a, b) => a + b, 0) / sessionSetRpes.length) * 10
          ) / 10
        : 0;

    const dur = Number(s.durationMinutes) || 0;
    if (dur > 0) {
      durationSum += dur;
      durationCount += 1;
    }
    if (avgRpe > 0) {
      rpeSum += avgRpe;
      rpeCount += 1;
    }

    sessionTrends.push({
      date: s.sessionDate,
      label: `W${s.week}·${s.dayId}`,
      dayId: s.dayId,
      week: s.week,
      durationMinutes: dur,
      avgRpe,
      tonnageKg: Math.round(sessionTonnage),
      hardSets: sessionHardSets,
    });

    const curDay = dailyActivity.get(s.sessionDate) || { workouts: 0, hardSets: 0 };
    curDay.workouts += 1;
    curDay.hardSets += sessionHardSets;
    dailyActivity.set(s.sessionDate, curDay);
  }

  const activeWeeks = Array.from(weekMuscleSets.keys());
  const latestMap = weekMuscleSets.get(latestWeek) || emptyMuscleRecord();

  const weeklyMuscleVolume: MuscleVolumeBar[] = CORE_MUSCLES.map((muscle) => {
    const latest = latestMap[muscle] || 0;
    const totalAcross = activeWeeks.reduce(
      (sum, wk) => sum + (weekMuscleSets.get(wk)?.[muscle] || 0),
      0
    );
    const avg =
      activeWeeks.length > 0 ? Math.round((totalAcross / activeWeeks.length) * 10) / 10 : 0;
    const zone: "under" | "optimal" | "high" =
      latest < landmark.mev
        ? "under"
        : latest > landmark.mrv
        ? "high"
        : "optimal";

    return {
      muscle,
      latestWeekSets: latest,
      avgWeeklySets: avg,
      mev: landmark.mev,
      mavLow: landmark.mavLow,
      mavHigh: landmark.mavHigh,
      mrv: landmark.mrv,
      zone,
    };
  });

  const e1rmList: ExerciseE1rmSeries[] = Array.from(e1rmMap.entries())
    .map(([exerciseId, val]) => {
      const sorted = [...val.points].sort((a, b) => a.date.localeCompare(b.date));
      const startKg = sorted[0]?.e1rmKg || 0;
      const latestKg = sorted[sorted.length - 1]?.e1rmKg || 0;
      const peakKg = Math.max(...sorted.map((p) => p.e1rmKg), 0);
      const deltaPct =
        startKg > 0 ? Math.round(((latestKg - startKg) / startKg) * 100) : 0;

      return {
        exerciseId,
        exerciseName: val.name,
        points: sorted,
        startKg,
        latestKg,
        peakKg,
        deltaPct,
      };
    })
    .sort((a, b) => b.points.length - a.points.length || b.peakKg - a.peakKg);

  // Habit map & 84-day heatmap
  const habitByDate = new Map<string, number>();
  for (const h of habits) {
    const hits =
      (h.proteinHits ? 1 : 0) +
      (h.carbsPortioned ? 1 : 0) +
      (h.waterLiters >= 2 ? 1 : 0) +
      (h.sleepHours >= 7 ? 1 : 0);
    habitByDate.set(h.date, hits);
  }

  const heatmap: HeatmapCell[] = [];
  for (let offset = 83; offset >= 0; offset--) {
    const d = new Date(nowMs - offset * 86400000);
    const iso = d.toISOString().slice(0, 10);
    const act = dailyActivity.get(iso) || { workouts: 0, hardSets: 0 };
    const hHits = habitByDate.get(iso) || 0;

    let level: 0 | 1 | 2 | 3 | 4 = 0;
    if (act.workouts > 0) {
      level = act.hardSets >= 18 ? 4 : act.hardSets >= 10 ? 3 : 2;
    } else if (hHits >= 3) {
      level = 1;
    }

    heatmap.push({
      date: iso,
      dayLabel: d.toLocaleDateString("en-US", { month: "short", day: "numeric" }),
      workouts: act.workouts,
      hardSets: act.hardSets,
      habitHits: hHits,
      level,
    });
  }

  // Weekly streaks across ISO weeks
  const trainedWeeks = Array.from(
    new Set(completedSessions.map((s) => getIsoWeekKey(s.sessionDate)))
  )
    .filter((w) => w !== "unknown")
    .sort();

  let currentWeeklyStreak = 0;
  let cursorMs = nowMs;
  const weekSet = new Set(trainedWeeks);
  if (!weekSet.has(getIsoWeekKey(new Date(cursorMs).toISOString().slice(0, 10)))) {
    cursorMs -= 7 * 86400000;
  }
  for (let i = 0; i < 52; i++) {
    const k = getIsoWeekKey(new Date(cursorMs).toISOString().slice(0, 10));
    if (!weekSet.has(k)) break;
    currentWeeklyStreak += 1;
    cursorMs -= 7 * 86400000;
  }

  let bestWeeklyStreak = currentWeeklyStreak;
  if (trainedWeeks.length > 0) {
    // Walk backwards 52 weeks from now for exact contiguous run
    let run = 0;
    for (let i = 51; i >= 0; i--) {
      const k = getIsoWeekKey(new Date(nowMs - i * 86400000 * 7).toISOString().slice(0, 10));
      if (weekSet.has(k)) {
        run += 1;
        if (run > bestWeeklyStreak) bestWeeklyStreak = run;
      } else {
        run = 0;
      }
    }
  }

  const last7Dates = Array.from({ length: 7 }, (_, i) =>
    new Date(nowMs - i * 86400000).toISOString().slice(0, 10)
  );
  const hitsLast7 = last7Dates.reduce((sum, dt) => sum + (habitByDate.get(dt) || 0), 0);
  const habitAdherence7dPct = Math.round((hitsLast7 / (7 * 4)) * 100);

  const recentTrends = sessionTrends.slice(-16);
  const readinessAlert = evaluateReadinessAlert({
    weeklyMuscleVolume,
    sessionTrends: recentTrends,
    habits,
    nowMs,
  });

  return {
    latestWeek,
    landmarkLabel: landmark.label,
    weeklyMuscleVolume,
    e1rmList,
    sessionTrends: recentTrends,
    heatmap,
    readinessAlert,
    overview: {
      totalWorkouts: completedSessions.length,
      totalHardSets,
      totalTonnageKg,
      avgDurationMin:
        durationCount > 0 ? Math.round(durationSum / durationCount) : 0,
      avgRpe: rpeCount > 0 ? Math.round((rpeSum / rpeCount) * 10) / 10 : 0,
      currentWeeklyStreak,
      bestWeeklyStreak,
      habitAdherence7dPct,
    },
  };
}

export interface ExerciseHistoryEntry {
  date: string;
  week: number;
  programKey: string;
  topWeightKg: number;
  topReps: number;
  topDurationSec: number;
  e1rmKg: number;
}

/** Extract chronological performance history for an exercise merged across tracks by canonical slug. */
export function getExerciseHistorySeries(
  sessions: AnalyticsSessionInput[],
  exerciseName: string,
  limit = 6
): ExerciseHistoryEntry[] {
  const targetSlug = canonicalizeExerciseSlug(exerciseName);
  if (!targetSlug) return [];

  const entries: ExerciseHistoryEntry[] = [];
  const sorted = [...sessions]
    .filter((s) => s.completed !== false)
    .sort((a, b) => a.sessionDate.localeCompare(b.sessionDate) || a.week - b.week);

  for (const s of sorted) {
    for (const ex of s.exercises || []) {
      const slug = canonicalizeExerciseSlug(ex.exerciseName);
      if (slug !== targetSlug) continue;
      const doneSets = (ex.sets || []).filter(
        (st) => st.completed !== false && st.setType !== "warmup"
      );
      if (doneSets.length === 0) continue;

      let topWeightKg = 0;
      let topReps = 0;
      let topDurationSec = 0;
      let bestE1rmKg = 0;

      for (const st of doneSets) {
        const w = Number(st.weightKg) || 0;
        const r = Number(st.reps) || 0;
        const dur = Number(st.durationSec) || 0;
        if (dur > topDurationSec) topDurationSec = dur;
        if (w > topWeightKg || (w === topWeightKg && r > topReps)) {
          topWeightKg = w;
          topReps = r;
        }
        if (w > 0 && r > 0) {
          bestE1rmKg = Math.max(bestE1rmKg, estimateOneRepMax(w, r));
        }
      }

      if (topWeightKg > 0 || topReps > 0 || topDurationSec > 0) {
        entries.push({
          date: s.sessionDate,
          week: s.week,
          programKey: s.programKey || "transform8",
          topWeightKg,
          topReps,
          topDurationSec,
          e1rmKg: bestE1rmKg,
        });
      }
    }
  }

  return entries.slice(-limit);
}
