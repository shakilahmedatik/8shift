import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/firebase-admin";
import { handleApiError } from "@/lib/api-utils";
import { WorkoutSessionLog } from "@/models/WorkoutSessionLog";
import { getPhaseForWeek } from "@/lib/program-data";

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

export async function GET(req: NextRequest) {
  try {
    const { uid } = await requireAuth(req);
    const sessions = await WorkoutSessionLog.find({ uid })
      .sort({ week: 1, sessionDate: 1, createdAt: 1 })
      .lean();

    // Compute PRs & 2-for-2 progression alerts
    const prs: Record<
      string,
      { exerciseName: string; maxWeightKg: number; maxReps: number; date: string }
    > = {};
    const twoForTwoHistory: Record<string, boolean[]> = {};

    for (const s of sessions) {
      if (!s.completed) continue;
      const targetMax = getPhaseMaxReps(s.phase);

      for (const ex of s.exercises) {
        const completedSets = (ex.sets || []).filter((st) => st.completed);
        if (completedSets.length === 0) continue;

        const topSet = completedSets.reduce((best, cur) =>
          cur.weightKg > best.weightKg ||
          (cur.weightKg === best.weightKg && cur.reps > best.reps)
            ? cur
            : best
        );

        const existingPr = prs[ex.exerciseId];
        if (
          !existingPr ||
          topSet.weightKg > existingPr.maxWeightKg ||
          (topSet.weightKg === existingPr.maxWeightKg &&
            topSet.reps > existingPr.maxReps)
        ) {
          prs[ex.exerciseId] = {
            exerciseName: ex.exerciseName,
            maxWeightKg: topSet.weightKg,
            maxReps: topSet.reps,
            date: s.sessionDate,
          };
        }

        const hitTwoExtra = topSet.reps >= targetMax + 2;
        if (!twoForTwoHistory[ex.exerciseId]) {
          twoForTwoHistory[ex.exerciseId] = [];
        }
        twoForTwoHistory[ex.exerciseId].push(hitTwoExtra);
      }
    }

    const twoForTwoAlerts = Object.entries(twoForTwoHistory)
      .filter(([, arr]) => arr.length >= 2 && arr[arr.length - 1] && arr[arr.length - 2])
      .map(([exerciseId]) => ({
        exerciseId,
        exerciseName: prs[exerciseId]?.exerciseName || exerciseId,
      }));

    return NextResponse.json({
      sessions,
      prs: Object.entries(prs).map(([exerciseId, data]) => ({
        exerciseId,
        ...data,
      })),
      twoForTwoAlerts,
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
    const phase = getPhaseForWeek(week).id;
    const dayId = body.dayId;

    if (!week || week < 1 || week > 8 || !["A", "B", "C", "D"].includes(dayId)) {
      return NextResponse.json({ error: "Invalid week or dayId" }, { status: 400 });
    }

    const session = await WorkoutSessionLog.findOneAndUpdate(
      { uid, week, dayId },
      {
        $set: {
          uid,
          week,
          phase,
          dayId,
          mode: body.mode === "gym" ? "gym" : "home",
          sessionDate: body.sessionDate || new Date().toISOString().slice(0, 10),
          warmupCompleted: Boolean(body.warmupCompleted),
          cooldownCompleted: Boolean(body.cooldownCompleted),
          exercises: Array.isArray(body.exercises) ? body.exercises : [],
          sessionRpe: body.sessionRpe ? Number(body.sessionRpe) : undefined,
          durationMinutes: body.durationMinutes ? Number(body.durationMinutes) : undefined,
          notes: body.notes || "",
          completed: Boolean(body.completed),
        },
      },
      { upsert: true, new: true }
    ).lean();

    return NextResponse.json({ session });
  } catch (err) {
    return handleApiError(err);
  }
}
