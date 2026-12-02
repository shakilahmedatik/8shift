import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/firebase-admin";
import { handleApiError } from "@/lib/api-utils";
import { WorkoutSessionLog, ISetLog } from "@/models/WorkoutSessionLog";
import { ProgramTemplate } from "@/models/ProgramTemplate";
import { getPhaseForWeek } from "@/lib/program-data";
import { estimateOneRepMax } from "@/lib/units";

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

function parseTargetRepMax(targetReps?: string): number | null {
  if (!targetReps) return null;
  // Ignore time/distance prescriptions like "30 sec" or "40m"
  if (/(sec|min|m\b|meter)/i.test(targetReps)) return null;
  const nums = targetReps.match(/\d+/g)?.map(Number).filter((n) => Number.isFinite(n) && n > 0);
  if (!nums || nums.length === 0) return null;
  return Math.max(...nums);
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

export async function GET(req: NextRequest) {
  try {
    const { uid } = await requireAuth(req);
    const programKeyFilter = (req.nextUrl.searchParams.get("programKey") || "").trim();

    const allSessions = await WorkoutSessionLog.find({ uid })
      .sort({ cycleNumber: 1, week: 1, sessionDate: 1, createdAt: 1 })
      .lean();

    const programKeys = Array.from(
      new Set(allSessions.map((s) => s.programKey || "transform8"))
    );
    const templates =
      programKeys.length > 0
        ? await ProgramTemplate.find({ key: { $in: programKeys } })
            .select("key days.exercises.exerciseId days.exercises.targetReps")
            .lean()
        : [];

    const targetRepsMap = new Map<string, number>();
    for (const tpl of templates) {
      for (const day of tpl.days || []) {
        for (const ex of day.exercises || []) {
          const parsedMax = parseTargetRepMax(ex.targetReps);
          if (parsedMax) {
            targetRepsMap.set(`${tpl.key}:${ex.exerciseId}`, parsedMax);
          }
        }
      }
    }

    const sessions = programKeyFilter
      ? allSessions.filter(
          (s) => (s.programKey || "transform8") === programKeyFilter
        )
      : allSessions;

    const prs: Record<
      string,
      {
        exerciseName: string;
        maxWeightKg: number;
        maxReps: number;
        maxDurationSec: number;
        bestE1rmKg: number;
        date: string;
      }
    > = {};
    const twoForTwoHistory: Record<string, boolean[]> = {};
    const lastSnapshots: Record<string, LastExerciseSnapshot> = {};

    for (const s of allSessions) {
      if (!s.completed) continue;
      const pKey = s.programKey || "transform8";
      const fallbackMax = getPhaseMaxReps(s.phase);
      const cycleNum = s.cycleNumber || 1;

      for (const ex of s.exercises || []) {
        const targetMax = targetRepsMap.get(`${pKey}:${ex.exerciseId}`) ?? fallbackMax;
        const completedWorking = (ex.sets || []).filter(
          (st: ISetLog) => st.completed && st.setType !== "warmup"
        );
        const completedSets =
          completedWorking.length > 0
            ? completedWorking
            : (ex.sets || []).filter((st: ISetLog) => st.completed);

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

        lastSnapshots[ex.exerciseId] = {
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
        const snap = lastSnapshots[exerciseId];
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

    return NextResponse.json({
      sessions,
      prs: Object.entries(prs).map(([exerciseId, data]) => ({
        exerciseId,
        ...data,
      })),
      twoForTwoAlerts,
      lastByExercise: lastSnapshots,
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const { uid } = await requireAuth(req);
    const body = await req.json();

    const week = Number(body.week);
    const cycleNumber = Math.max(1, Number(body.cycleNumber) || 1);
    const programKey = (typeof body.programKey === "string" && body.programKey.trim()) || "transform8";
    const phase = getPhaseForWeek(week).id;
    const dayId = typeof body.dayId === "string" ? body.dayId.trim() : "";

    if (!week || week < 1 || week > 52 || !dayId) {
      return NextResponse.json({ error: "Invalid week or dayId" }, { status: 400 });
    }

    const filter =
      programKey === "transform8" && cycleNumber === 1
        ? {
            uid,
            week,
            dayId,
            $and: [
              { $or: [{ programKey: "transform8" }, { programKey: { $exists: false } }] },
              { $or: [{ cycleNumber: 1 }, { cycleNumber: { $exists: false } }] },
            ],
          }
        : { uid, programKey, cycleNumber, week, dayId };

    const session = await WorkoutSessionLog.findOneAndUpdate(
      filter,
      {
        $set: {
          uid,
          programKey,
          cycleNumber,
          clientSessionId: body.clientSessionId,
          week,
          phase,
          dayId,
          mode: body.mode === "gym" ? "gym" : "home",
          sessionDate: body.sessionDate || new Date().toISOString().slice(0, 10),
          startedAt: body.startedAt ? new Date(body.startedAt) : undefined,
          completedAt: body.completedAt ? new Date(body.completedAt) : new Date(),
          warmupCompleted: Boolean(body.warmupCompleted),
          cooldownCompleted: Boolean(body.cooldownCompleted),
          exercises: Array.isArray(body.exercises) ? body.exercises : [],
          sessionRpe: body.sessionRpe ? Number(body.sessionRpe) : undefined,
          durationMinutes: body.durationMinutes ? Number(body.durationMinutes) : undefined,
          notes: body.notes || "",
          completed: Boolean(body.completed),
        },
      },
      { upsert: true, returnDocument: "after" }
    ).lean();

    return NextResponse.json({ session });
  } catch (err) {
    return handleApiError(err);
  }
}
