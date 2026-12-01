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
    if (typeof body.showOnLeaderboard === "boolean") {
      allowed.showOnLeaderboard = body.showOnLeaderboard;
    }
    if (Array.isArray(body.scheduleOverrides)) {
      allowed.scheduleOverrides = body.scheduleOverrides;
    }

    const updated = await UserProfile.findOneAndUpdate(
      { uid },
      { $set: allowed },
      { new: true }
    ).lean();

    return NextResponse.json({ user: { ...updated, isAdmin } });
  } catch (err) {
    return handleApiError(err);
  }
}
