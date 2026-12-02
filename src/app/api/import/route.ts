import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/firebase-admin";
import { handleApiError } from "@/lib/api-utils";
import { WorkoutSessionLog, MetricType } from "@/models/WorkoutSessionLog";
import { BodyMeasurement } from "@/models/BodyMeasurement";
import { getPhaseForWeek } from "@/lib/program-data";

interface ImportedExerciseInput {
  exerciseId: string;
  exerciseName: string;
  mode?: "home" | "gym";
  metricType?: MetricType;
  sets: {
    setNumber: number;
    setType?: "warmup" | "working" | "dropset" | "amrap";
    metricType?: MetricType;
    weightKg: number;
    reps: number;
    durationSec?: number;
    distanceM?: number;
    rpe?: number;
    completed: boolean;
  }[];
  notes?: string;
}

interface ImportedSessionInput {
  programKey?: string;
  cycleNumber?: number;
  week: number;
  dayId: string;
  mode?: "home" | "gym";
  sessionDate: string;
  completed?: boolean;
  sessionRpe?: number;
  notes?: string;
  exercises: ImportedExerciseInput[];
}

interface ImportedMeasurementInput {
  date: string;
  week?: number;
  weightKg?: number;
  waistCm?: number;
  chestCm?: number;
  armsCm?: number;
  thighsCm?: number;
  bodyFatPct?: number;
  notes?: string;
}

export async function POST(req: NextRequest) {
  try {
    const { uid } = await requireAuth(req);
    const body = await req.json();

    const sessionsInput: ImportedSessionInput[] = Array.isArray(body.sessions)
      ? body.sessions.slice(0, 200)
      : [];
    const measurementsInput: ImportedMeasurementInput[] = Array.isArray(body.measurements)
      ? body.measurements.slice(0, 200)
      : [];

    let importedSessions = 0;
    let importedMeasurements = 0;

    for (const s of sessionsInput) {
      const week = Math.max(1, Math.min(52, Number(s.week) || 1));
      const dayId = typeof s.dayId === "string" && s.dayId.trim() ? s.dayId.trim() : "A";
      const programKey =
        typeof s.programKey === "string" && s.programKey.trim()
          ? s.programKey.trim()
          : "transform8";
      const cycleNumber = Math.max(1, Number(s.cycleNumber) || 1);
      const phase = getPhaseForWeek(week).id;
      const sessionDate =
        typeof s.sessionDate === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s.sessionDate)
          ? s.sessionDate
          : new Date().toISOString().slice(0, 10);

      if (!Array.isArray(s.exercises) || s.exercises.length === 0) continue;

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

      await WorkoutSessionLog.findOneAndUpdate(
        filter,
        {
          $set: {
            uid,
            programKey,
            cycleNumber,
            week,
            phase,
            dayId,
            mode: s.mode === "gym" ? "gym" : "home",
            sessionDate,
            completedAt: new Date(sessionDate + "T12:00:00Z"),
            warmupCompleted: true,
            cooldownCompleted: true,
            exercises: s.exercises.map((ex) => ({
              exerciseId: ex.exerciseId || ex.exerciseName.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
              exerciseName: ex.exerciseName,
              mode: ex.mode === "gym" ? "gym" : "home",
              metricType: ex.metricType || "weight_reps",
              sets: (ex.sets || []).map((st, idx) => ({
                setNumber: Number(st.setNumber) || idx + 1,
                setType: st.setType || "working",
                metricType: st.metricType || ex.metricType || "weight_reps",
                weightKg: Number(st.weightKg) || 0,
                reps: Number(st.reps) || 0,
                durationSec: st.durationSec !== undefined ? Number(st.durationSec) : undefined,
                distanceM: st.distanceM !== undefined ? Number(st.distanceM) : undefined,
                rpe: st.rpe !== undefined ? Number(st.rpe) : undefined,
                completed: st.completed !== false,
              })),
              notes: ex.notes || "",
            })),
            sessionRpe: s.sessionRpe ? Number(s.sessionRpe) : undefined,
            notes: s.notes || "Imported from spreadsheet",
            completed: s.completed !== false,
          },
        },
        { upsert: true }
      );
      importedSessions += 1;
    }

    for (const m of measurementsInput) {
      const date =
        typeof m.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(m.date)
          ? m.date
          : new Date().toISOString().slice(0, 10);
      const week = Math.max(1, Math.min(52, Number(m.week) || 1));

      await BodyMeasurement.findOneAndUpdate(
        { uid, date },
        {
          $set: {
            uid,
            date,
            week,
            weightKg: m.weightKg !== undefined ? Number(m.weightKg) : undefined,
            waistCm: m.waistCm !== undefined ? Number(m.waistCm) : undefined,
            chestCm: m.chestCm !== undefined ? Number(m.chestCm) : undefined,
            armsCm: m.armsCm !== undefined ? Number(m.armsCm) : undefined,
            thighsCm: m.thighsCm !== undefined ? Number(m.thighsCm) : undefined,
            bodyFatPct: m.bodyFatPct !== undefined ? Number(m.bodyFatPct) : undefined,
            notes: m.notes || "",
          },
        },
        { upsert: true }
      );
      importedMeasurements += 1;
    }

    return NextResponse.json({
      ok: true,
      importedSessions,
      importedMeasurements,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
