import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/firebase-admin";
import { handleApiError } from "@/lib/api-utils";
import { UserProfile } from "@/models/UserProfile";
import { WorkoutSessionLog } from "@/models/WorkoutSessionLog";
import { BodyMeasurement } from "@/models/BodyMeasurement";
import { DailyHabitLog } from "@/models/DailyHabitLog";
import { BenchmarkRetest } from "@/models/BenchmarkRetest";
import {
  enforceRateLimit,
  getClientIp,
  invalidateCachePrefix,
  logActivityEvent,
  readJsonWithLimit,
} from "@/lib/security";

export async function POST(req: NextRequest) {
  try {
    const { uid, email, isAdmin } = await requireAuth(req);
    const ip = getClientIp(req);

    await enforceRateLimit(req, {
      scope: "profile:reset",
      identifier: uid,
      limit: 10,
      windowMs: 10 * 60_000,
      uid,
      email,
    });

    const body = await readJsonWithLimit<{
      includeMeasurements?: boolean;
      includeHabits?: boolean;
      includeBenchmarks?: boolean;
    }>(req);

    const includeMeasurements = Boolean(body.includeMeasurements);
    const includeHabits = Boolean(body.includeHabits);
    const includeBenchmarks = Boolean(body.includeBenchmarks);

    const today = new Date().toISOString().slice(0, 10);

    const deleteOps: Promise<{ deletedCount?: number }>[] = [
      WorkoutSessionLog.deleteMany({ uid }),
    ];
    if (includeMeasurements) deleteOps.push(BodyMeasurement.deleteMany({ uid }));
    if (includeHabits) deleteOps.push(DailyHabitLog.deleteMany({ uid }));
    if (includeBenchmarks) deleteOps.push(BenchmarkRetest.deleteMany({ uid }));

    const [results, updatedUser] = await Promise.all([
      Promise.all(deleteOps),
      UserProfile.findOneAndUpdate(
        { uid },
        {
          $set: {
            currentCycle: 1,
            startDate: today,
            scheduleOverrides: [],
          },
        },
        { returnDocument: "after" }
      ).lean(),
    ]);

    invalidateCachePrefix("leaderboard:");

    const deletedWorkouts = results[0]?.deletedCount || 0;
    const scopeParts = ["workouts", "cycle/schedule"];
    if (includeMeasurements) scopeParts.push("measurements");
    if (includeHabits) scopeParts.push("habits");
    if (includeBenchmarks) scopeParts.push("benchmarks");

    void logActivityEvent({
      uid,
      email,
      ip,
      category: "reset",
      action: "history_reset",
      severity: "info",
      summary: `User reset ${scopeParts.join(", ")} (${deletedWorkouts} sessions cleared)`,
    });

    return NextResponse.json({
      ok: true,
      deletedWorkouts,
      user: updatedUser ? { ...updatedUser, isAdmin } : null,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
