import { NextRequest, NextResponse } from "next/server";
import { deleteFirebaseUser, requireAuth } from "@/lib/firebase-admin";
import { handleApiError } from "@/lib/api-utils";
import { UserProfile } from "@/models/UserProfile";
import { WorkoutSessionLog } from "@/models/WorkoutSessionLog";
import { BodyMeasurement } from "@/models/BodyMeasurement";
import { DailyHabitLog } from "@/models/DailyHabitLog";
import { BenchmarkRetest } from "@/models/BenchmarkRetest";
import { ProgramTemplate } from "@/models/ProgramTemplate";
import { ActivityEvent } from "@/models/ActivityEvent";
import {
  enforceRateLimit,
  invalidateCachePrefix,
  readJsonWithLimit,
} from "@/lib/security";

export async function GET(req: NextRequest) {
  try {
    const { user, isAdmin } = await requireAuth(req);
    return NextResponse.json({ user: { ...user, isAdmin } });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const { uid, isAdmin } = await requireAuth(req);
    await enforceRateLimit(req, {
      scope: "profile:patch",
      identifier: uid,
      limit: 60,
      windowMs: 60_000,
      uid,
    });

    const body = await readJsonWithLimit<Record<string, unknown>>(req);

    const allowed: Record<string, unknown> = {};
    if (typeof body.startDate === "string" && /^\d{4}-\d{2}-\d{2}$/.test(body.startDate)) {
      allowed.startDate = body.startDate;
    }
    if (body.defaultMode === "home" || body.defaultMode === "gym") {
      allowed.defaultMode = body.defaultMode;
    }
    if (body.weightUnit === "kg" || body.weightUnit === "lbs") {
      allowed.weightUnit = body.weightUnit;
    }
    if (typeof body.currentCycle === "number" && body.currentCycle >= 1 && body.currentCycle <= 100) {
      allowed.currentCycle = Math.floor(body.currentCycle);
    }
    if (
      typeof body.trainingGoal === "string" &&
      ["recomp", "muscle", "strength", "fat_loss", "athletic", "mobility"].includes(
        body.trainingGoal
      )
    ) {
      allowed.trainingGoal = body.trainingGoal;
    }
    if (
      typeof body.experienceLevel === "string" &&
      ["beginner", "intermediate", "advanced"].includes(body.experienceLevel)
    ) {
      allowed.experienceLevel = body.experienceLevel;
    }
    if (typeof body.daysPerWeek === "number" && body.daysPerWeek >= 2 && body.daysPerWeek <= 7) {
      allowed.daysPerWeek = Math.floor(body.daysPerWeek);
    }
    if (typeof body.sessionMinutes === "number" && body.sessionMinutes >= 15 && body.sessionMinutes <= 120) {
      allowed.sessionMinutes = Math.floor(body.sessionMinutes);
    }
    if (Array.isArray(body.equipmentAccess)) {
      allowed.equipmentAccess = body.equipmentAccess
        .filter((x: unknown): x is string => typeof x === "string")
        .slice(0, 30)
        .map((s) => s.slice(0, 40));
    }
    if (Array.isArray(body.excludedJoints)) {
      allowed.excludedJoints = body.excludedJoints
        .filter((x: unknown): x is string => typeof x === "string")
        .slice(0, 20)
        .map((s) => s.slice(0, 40));
    }
    if (typeof body.activeProgramKey === "string" && body.activeProgramKey.trim()) {
      allowed.activeProgramKey = body.activeProgramKey.trim().slice(0, 80);
    }
    if (typeof body.onboardingCompleted === "boolean") {
      allowed.onboardingCompleted = body.onboardingCompleted;
    }
    if (typeof body.showOnLeaderboard === "boolean") {
      allowed.showOnLeaderboard = body.showOnLeaderboard;
    }
    if (Array.isArray(body.scheduleOverrides)) {
      allowed.scheduleOverrides = body.scheduleOverrides.slice(0, 400);
    }

    const updated = await UserProfile.findOneAndUpdate(
      { uid },
      { $set: allowed },
      { returnDocument: "after" }
    ).lean();

    if ("showOnLeaderboard" in allowed || "experienceLevel" in allowed || "activeProgramKey" in allowed) {
      invalidateCachePrefix("leaderboard:");
    }

    return NextResponse.json({ user: { ...updated, isAdmin } });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const { uid } = await requireAuth(req);
    await enforceRateLimit(req, {
      scope: "profile:delete",
      identifier: uid,
      limit: 5,
      windowMs: 10 * 60_000,
      uid,
    });

    await Promise.all([
      WorkoutSessionLog.deleteMany({ uid }),
      BodyMeasurement.deleteMany({ uid }),
      DailyHabitLog.deleteMany({ uid }),
      BenchmarkRetest.deleteMany({ uid }),
      ProgramTemplate.deleteMany({ ownerUid: uid, isSystem: false }),
      ActivityEvent.deleteMany({ uid }),
      UserProfile.deleteOne({ uid }),
    ]);

    await deleteFirebaseUser(uid);
    invalidateCachePrefix("leaderboard:");

    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
