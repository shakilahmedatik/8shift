import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/firebase-admin";
import { handleApiError } from "@/lib/api-utils";
import { WorkoutSessionLog } from "@/models/WorkoutSessionLog";
import { ProgramTemplate } from "@/models/ProgramTemplate";
import { getPhaseForWeek } from "@/lib/program-data";
import {
  computeSessionProgressions,
  parseTargetRepMax,
  type LastExerciseSnapshot,
} from "@/lib/progression";

export type { LastExerciseSnapshot };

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

    const { prs, lastByExercise, twoForTwoAlerts } = computeSessionProgressions(
      allSessions,
      targetRepsMap
    );

    return NextResponse.json({
      sessions,
      prs: Object.entries(prs).map(([exerciseId, data]) => ({
        exerciseId,
        ...data,
      })),
      twoForTwoAlerts,
      lastByExercise,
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
