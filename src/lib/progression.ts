import { getPhaseForWeek } from "@/lib/program-data";
import { estimateOneRepMax } from "@/lib/units";

export interface ProgressionSetInput {
  setNumber: number;
  setType?: string;
  weightKg: number;
  reps: number;
  durationSec?: number;
  distanceM?: number;
  rpe?: number;
  completed?: boolean;
}

export interface ProgressionExerciseInput {
  exerciseId: string;
  exerciseName: string;
  metricType?: string;
  sets?: ProgressionSetInput[];
}

export interface ProgressionSessionInput {
  programKey?: string;
  cycleNumber?: number;
  week: number;
  phase?: number;
  dayId: string;
  sessionDate: string;
  completed?: boolean;
  exercises?: ProgressionExerciseInput[];
}

export interface LastExerciseSnapshot {
  exerciseId: string;
  exerciseName: string;
  sessionDate: string;
  week: number;
  cycleNumber: number;
  metricType: string;
  topWeightKg: number;
  topReps: number;
  topDurationSec: number;
  topDistanceM: number;
  bestE1rmKg: number;
  sets: {
    setNumber: number;
    setType?: string;
    weightKg: number;
    reps: number;
    durationSec?: number;
    distanceM?: number;
    rpe?: number;
  }[];
  suggestedWeightKg: number;
  suggestedReps: number;
  readyToProgress?: boolean;
  progressionNote: string;
}

export interface ExercisePrSummary {
  exerciseName: string;
  maxWeightKg: number;
  maxReps: number;
  maxDurationSec: number;
  bestE1rmKg: number;
  date: string;
}

export function parseTargetRepMax(targetReps?: string): number | null {
  if (!targetReps) return null;
  if (/(sec|min|m\b|meter)/i.test(targetReps)) return null;
  const nums = targetReps
    .match(/\d+/g)
    ?.map(Number)
    .filter((n) => Number.isFinite(n) && n > 0);
  if (!nums || nums.length === 0) return null;
  return Math.max(...nums);
}

function getPhaseMaxReps(phase: number): number {
  switch (phase) {
    case 1:
      return 12;
    case 2:
    case 3:
      return 10;
    case 4:
      return 8;
    default:
      return 12;
  }
}

export function computeSessionProgressions(
  sessions: ProgressionSessionInput[],
  targetRepsMap?: Map<string, number>
) {
  const ordered = [...sessions].sort((a, b) => {
    const cDiff = (a.cycleNumber || 1) - (b.cycleNumber || 1);
    if (cDiff !== 0) return cDiff;
    const wDiff = (a.week || 1) - (b.week || 1);
    if (wDiff !== 0) return wDiff;
    return (a.sessionDate || "").localeCompare(b.sessionDate || "");
  });

  const prs: Record<string, ExercisePrSummary> = {};
  const twoForTwoHistory: Record<string, boolean[]> = {};
  const lastByExercise: Record<string, LastExerciseSnapshot> = {};

  for (const s of ordered) {
    if (!s.completed) continue;
    const pKey = s.programKey || "transform8";
    const resolvedPhase = s.phase ?? getPhaseForWeek(s.week).id;
    const fallbackMax = getPhaseMaxReps(resolvedPhase);
    const cycleNum = s.cycleNumber || 1;

    for (const ex of s.exercises || []) {
      const targetMax = targetRepsMap?.get(`${pKey}:${ex.exerciseId}`) ?? fallbackMax;
      const completedWorking = (ex.sets || []).filter(
        (st) => st.completed && st.setType !== "warmup"
      );
      const completedSets =
        completedWorking.length > 0
          ? completedWorking
          : (ex.sets || []).filter((st) => st.completed);

      if (completedSets.length === 0) continue;

      const topSet = completedSets.reduce((best, cur) => {
        const curDur = cur.durationSec || 0;
        const bestDur = best.durationSec || 0;
        if (ex.metricType === "seconds") {
          return curDur > bestDur ? cur : best;
        }
        if (
          cur.weightKg > best.weightKg ||
          (cur.weightKg === best.weightKg && cur.reps > best.reps)
        ) {
          return cur;
        }
        return best;
      });

      const topDur = topSet.durationSec || 0;
      const sessionBestE1rm = completedSets.reduce((best, st) => {
        if (st.weightKg <= 0 || st.reps <= 0) return best;
        return Math.max(best, estimateOneRepMax(st.weightKg, st.reps));
      }, 0);

      const existingPr = prs[ex.exerciseId];
      if (
        !existingPr ||
        topSet.weightKg > existingPr.maxWeightKg ||
        (topSet.weightKg === existingPr.maxWeightKg &&
          topSet.reps > existingPr.maxReps) ||
        sessionBestE1rm > existingPr.bestE1rmKg ||
        (topSet.weightKg === 0 &&
          existingPr.maxWeightKg === 0 &&
          topDur > existingPr.maxDurationSec)
      ) {
        prs[ex.exerciseId] = {
          exerciseName: ex.exerciseName,
          maxWeightKg: Math.max(topSet.weightKg, existingPr?.maxWeightKg || 0),
          maxReps:
            topSet.weightKg >= (existingPr?.maxWeightKg || 0)
              ? topSet.reps
              : existingPr?.maxReps || topSet.reps,
          maxDurationSec: Math.max(topDur, existingPr?.maxDurationSec || 0),
          bestE1rmKg: Math.max(sessionBestE1rm, existingPr?.bestE1rmKg || 0),
          date: s.sessionDate,
        };
      }

      const hitTwoExtra = topSet.reps >= targetMax + 2;
      if (!twoForTwoHistory[ex.exerciseId]) {
        twoForTwoHistory[ex.exerciseId] = [];
      }
      twoForTwoHistory[ex.exerciseId].push(hitTwoExtra);

      const hist = twoForTwoHistory[ex.exerciseId];
      const triggered2For2 =
        hist.length >= 2 && hist[hist.length - 1] && hist[hist.length - 2];

      let suggestedWeightKg = topSet.weightKg;
      let suggestedReps = topSet.reps;
      let progressionNote = "Match or beat last session with clean form.";

      if (ex.metricType === "seconds") {
        progressionNote = `Beat last hold (${topDur || 30}s) by +5s.`;
      } else if (triggered2For2) {
        if (topSet.weightKg > 0) {
          suggestedWeightKg = Math.round((topSet.weightKg + 2.5) * 2) / 2;
          progressionNote = `2-for-2 triggered! Increase load to ${suggestedWeightKg} kg.`;
        } else {
          suggestedReps = topSet.reps + 2;
          progressionNote = "2-for-2 triggered! Add +2 reps or harder variation.";
        }
      } else if (topSet.reps < targetMax) {
        suggestedReps = topSet.reps + 1;
        progressionNote = `Keep ${
          topSet.weightKg > 0 ? `${topSet.weightKg} kg` : "bodyweight"
        } and aim for ${suggestedReps} reps.`;
      }

      lastByExercise[ex.exerciseId] = {
        exerciseId: ex.exerciseId,
        exerciseName: ex.exerciseName,
        sessionDate: s.sessionDate,
        week: s.week,
        cycleNumber: cycleNum,
        metricType: ex.metricType || "weight_reps",
        topWeightKg: topSet.weightKg,
        topReps: topSet.reps,
        topDurationSec: topDur,
        topDistanceM: topSet.distanceM || 0,
        bestE1rmKg: prs[ex.exerciseId]?.bestE1rmKg || sessionBestE1rm,
        sets: completedSets.map((st) => ({
          setNumber: st.setNumber,
          setType: st.setType || "working",
          weightKg: st.weightKg,
          reps: st.reps,
          durationSec: st.durationSec,
          distanceM: st.distanceM,
          rpe: st.rpe,
        })),
        suggestedWeightKg,
        suggestedReps,
        readyToProgress: triggered2For2,
        progressionNote,
      };
    }
  }

  const twoForTwoAlerts = Object.entries(twoForTwoHistory)
    .filter(([, arr]) => arr.length >= 2 && arr[arr.length - 1] && arr[arr.length - 2])
    .map(([exerciseId]) => {
      const snap = lastByExercise[exerciseId];
      return {
        exerciseId,
        exerciseName: prs[exerciseId]?.exerciseName || exerciseId,
        topWeightKg: snap?.topWeightKg || 0,
        suggestedWeightKg: snap?.suggestedWeightKg || 0,
        topReps: snap?.topReps || 0,
        suggestedReps: snap?.suggestedReps || 0,
        metricType: snap?.metricType || "weight_reps",
        progressionNote: snap?.progressionNote || "",
      };
    });

  return { prs, lastByExercise, twoForTwoAlerts };
}
