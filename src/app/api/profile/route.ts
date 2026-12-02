import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/firebase-admin";
import { handleApiError } from "@/lib/api-utils";
import { UserProfile } from "@/models/UserProfile";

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
    const body = await req.json();

    const allowed: Record<string, unknown> = {};
    if (typeof body.startDate === "string") allowed.startDate = body.startDate;
    if (body.defaultMode === "home" || body.defaultMode === "gym") {
      allowed.defaultMode = body.defaultMode;
    }
    if (body.weightUnit === "kg" || body.weightUnit === "lbs") {
      allowed.weightUnit = body.weightUnit;
    }
    if (typeof body.currentCycle === "number" && body.currentCycle >= 1) {
      allowed.currentCycle = Math.floor(body.currentCycle);
    }
    if (
      ["recomp", "muscle", "strength", "fat_loss", "athletic", "mobility"].includes(
        body.trainingGoal
      )
    ) {
      allowed.trainingGoal = body.trainingGoal;
    }
    if (["beginner", "intermediate", "advanced"].includes(body.experienceLevel)) {
      allowed.experienceLevel = body.experienceLevel;
    }
    if (typeof body.daysPerWeek === "number" && body.daysPerWeek >= 2 && body.daysPerWeek <= 7) {
      allowed.daysPerWeek = Math.floor(body.daysPerWeek);
    }
    if (typeof body.sessionMinutes === "number" && body.sessionMinutes >= 15 && body.sessionMinutes <= 120) {
      allowed.sessionMinutes = Math.floor(body.sessionMinutes);
    }
    if (Array.isArray(body.equipmentAccess)) {
      allowed.equipmentAccess = body.equipmentAccess.filter(
        (x: unknown) => typeof x === "string"
      );
    }
    if (Array.isArray(body.excludedJoints)) {
      allowed.excludedJoints = body.excludedJoints.filter(
        (x: unknown) => typeof x === "string"
      );
    }
    if (typeof body.activeProgramKey === "string" && body.activeProgramKey.trim()) {
      allowed.activeProgramKey = body.activeProgramKey.trim();
    }
    if (typeof body.onboardingCompleted === "boolean") {
      allowed.onboardingCompleted = body.onboardingCompleted;
    }
    if (typeof body.showOnLeaderboard === "boolean") {
      allowed.showOnLeaderboard = body.showOnLeaderboard;
    }
    if (Array.isArray(body.scheduleOverrides)) {
      allowed.scheduleOverrides = body.scheduleOverrides;
    }

    const updated = await UserProfile.findOneAndUpdate(
      { uid },
      { $set: allowed },
      { returnDocument: "after" }
    ).lean();

    return NextResponse.json({ user: { ...updated, isAdmin } });
  } catch (err) {
    return handleApiError(err);
  }
}
