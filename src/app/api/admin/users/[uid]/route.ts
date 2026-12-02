import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/firebase-admin";
import { handleApiError } from "@/lib/api-utils";
import { UserProfile } from "@/models/UserProfile";
import { WorkoutSessionLog } from "@/models/WorkoutSessionLog";
import { BodyMeasurement } from "@/models/BodyMeasurement";
import { BenchmarkRetest } from "@/models/BenchmarkRetest";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ uid: string }> }
) {
  try {
    const { isAdmin, uid: adminUid } = await requireAuth(req);
    if (!isAdmin) throw new Error("FORBIDDEN");

    const { uid } = await context.params;
    const body = await req.json();

    const updates: Record<string, unknown> = {};
    if (body.role === "user" || body.role === "admin") {
      if (uid === adminUid && body.role !== "admin") {
        return NextResponse.json(
          { error: "Cannot demote yourself" },
          { status: 400 }
        );
      }
      updates.role = body.role;
    }
    if (typeof body.isBanned === "boolean") {
      if (uid === adminUid && body.isBanned) {
        return NextResponse.json(
          { error: "Cannot ban yourself" },
          { status: 400 }
        );
      }
      updates.isBanned = body.isBanned;
    }
    if (typeof body.showOnLeaderboard === "boolean") {
      updates.showOnLeaderboard = body.showOnLeaderboard;
    }

    const updated = await UserProfile.findOneAndUpdate(
      { uid },
      { $set: updates },
      { returnDocument: "after" }
    ).lean();

    if (!updated) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    return NextResponse.json({ user: updated });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ uid: string }> }
) {
  try {
    const { isAdmin, uid: adminUid } = await requireAuth(req);
    if (!isAdmin) throw new Error("FORBIDDEN");

    const { uid } = await context.params;
    const action = req.nextUrl.searchParams.get("action") || "reset";

    await Promise.all([
      WorkoutSessionLog.deleteMany({ uid }),
      BodyMeasurement.deleteMany({ uid }),
      BenchmarkRetest.deleteMany({ uid }),
    ]);

    if (action === "delete" && uid !== adminUid) {
      await UserProfile.deleteOne({ uid });
    }

    return NextResponse.json({ ok: true, action });
  } catch (err) {
    return handleApiError(err);
  }
}
