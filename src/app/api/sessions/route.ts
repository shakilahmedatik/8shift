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
import {
  enforceRateLimit,
  getClientIp,
  invalidateCachePrefix,
  logActivityEvent,
  readJsonWithLimit,
} from "@/lib/security";
import { validateSessionPayload } from "@/lib/validation";

export type { LastExerciseSnapshot };

export async function GET(req: NextRequest) {
  try {
    const { uid } = await requireAuth(req);
    await enforceRateLimit(req, {
      scope: "sessions:get",
      identifier: uid,
      limit: 90,
      windowMs: 60_000,
      l1Only: true,
      uid,
    });

    const programKeyFilter = (req.nextUrl.searchParams.get("programKey") || "")
      .trim()
      .slice(0, 80);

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
    const { uid, email } = await requireAuth(req);
    const ip = getClientIp(req);

    await enforceRateLimit(req, {
      scope: "sessions:post",
      identifier: uid,
      limit: 60,
      windowMs: 60_000,
      uid,
      email,
    });

    const rawBody = await readJsonWithLimit(req);
    const validated = validateSessionPayload(rawBody);
    if (!validated.ok) {
      if (validated.suspicious) {
        void logActivityEvent({
          uid,
          email,
          ip,
          category: "security",
          action: "payload_rejected",
          severity: "high",
          summary: `Rejected suspicious session payload: ${validated.error}`,
        });
      }
      return NextResponse.json({ error: validated.error }, { status: 400 });
    }

    const data = validated.data;
    const phase = getPhaseForWeek(data.week).id;

    const filter =
      data.programKey === "transform8" && data.cycleNumber === 1
        ? {
            uid,
            week: data.week,
            dayId: data.dayId,
            $and: [
              { $or: [{ programKey: "transform8" }, { programKey: { $exists: false } }] },
              { $or: [{ cycleNumber: 1 }, { cycleNumber: { $exists: false } }] },
            ],
          }
        : {
            uid,
            programKey: data.programKey,
            cycleNumber: data.cycleNumber,
            week: data.week,
            dayId: data.dayId,
          };

    const session = await WorkoutSessionLog.findOneAndUpdate(
      filter,
      {
        $set: {
          uid,
          programKey: data.programKey,
          cycleNumber: data.cycleNumber,
          clientSessionId: data.clientSessionId,
          week: data.week,
          phase,
          dayId: data.dayId,
          mode: data.mode,
          sessionDate: data.sessionDate,
          startedAt: data.startedAt,
          completedAt: data.completedAt,
          warmupCompleted: data.warmupCompleted,
          cooldownCompleted: data.cooldownCompleted,
          exercises: data.exercises,
          sessionRpe: data.sessionRpe,
          durationMinutes: data.durationMinutes,
          notes: data.notes,
          completed: data.completed,
        },
      },
      { upsert: true, returnDocument: "after" }
    ).lean();

    invalidateCachePrefix("leaderboard:");

    if (data.completed) {
      // Flag abnormal write spikes (e.g. >35 sessions logged in the last hour)
      const recentCount = await WorkoutSessionLog.countDocuments({
        uid,
        updatedAt: { $gte: new Date(Date.now() - 60 * 60 * 1000) },
      });
      if (recentCount > 35) {
        void logActivityEvent({
          uid,
          email,
          ip,
          category: "security",
          action: "anomaly_flagged",
          severity: "warn",
          summary: `High workout logging spike (${recentCount} sessions updated in 1h)`,
        });
      } else {
        void logActivityEvent({
          uid,
          email,
          ip,
          category: "workout",
          action: "session_logged",
          severity: "info",
          summary: `Completed ${data.programKey} W${data.week} Day ${data.dayId} (${data.exercises.length} exercises)`,
        });
      }
    }

    return NextResponse.json({ session });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const { uid, email } = await requireAuth(req);
    const ip = getClientIp(req);

    await enforceRateLimit(req, {
      scope: "sessions:delete",
      identifier: uid,
      limit: 60,
      windowMs: 60_000,
      uid,
      email,
    });

    const sp = req.nextUrl.searchParams;
    const id = (sp.get("id") || "").trim();
    const programKey = (sp.get("programKey") || "").trim();
    const week = Number(sp.get("week"));
    const dayId = (sp.get("dayId") || "").trim();
    const cycleNumber = Number(sp.get("cycleNumber") || 1);

    let deletedCount = 0;
    let summaryDetail = "";

    if (id) {
      const res = await WorkoutSessionLog.deleteOne({ _id: id, uid });
      deletedCount = res.deletedCount || 0;
      summaryDetail = `id=${id}`;
    } else if (week >= 1 && week <= 52 && dayId) {
      const targetProgram = programKey || "transform8";
      const targetCycle = Math.max(1, cycleNumber || 1);
      const filter =
        targetProgram === "transform8" && targetCycle === 1
          ? {
              uid,
              week,
              dayId,
              $and: [
                { $or: [{ programKey: "transform8" }, { programKey: { $exists: false } }] },
                { $or: [{ cycleNumber: 1 }, { cycleNumber: { $exists: false } }] },
              ],
            }
          : { uid, programKey: targetProgram, cycleNumber: targetCycle, week, dayId };

      const res = await WorkoutSessionLog.deleteOne(filter);
      deletedCount = res.deletedCount || 0;
      summaryDetail = `${targetProgram} c${targetCycle} W${week} ${dayId}`;
    } else {
      return NextResponse.json(
        { error: "Provide session id or (week, dayId)" },
        { status: 400 }
      );
    }

    if (deletedCount > 0) {
      invalidateCachePrefix("leaderboard:");
      void logActivityEvent({
        uid,
        email,
        ip,
        category: "workout",
        action: "session_deleted",
        severity: "info",
        summary: `Deleted workout session (${summaryDetail})`,
      });
    }

    return NextResponse.json({ ok: true, deletedCount });
  } catch (err) {
    return handleApiError(err);
  }
}
