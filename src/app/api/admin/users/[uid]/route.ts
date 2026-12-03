import { NextRequest, NextResponse } from "next/server";
import {
  deleteFirebaseUser,
  requireAuth,
  setFirebaseUserDisabled,
} from "@/lib/firebase-admin";
import { handleApiError } from "@/lib/api-utils";
import { UserProfile } from "@/models/UserProfile";
import { WorkoutSessionLog } from "@/models/WorkoutSessionLog";
import { BodyMeasurement } from "@/models/BodyMeasurement";
import { BenchmarkRetest } from "@/models/BenchmarkRetest";
import { DailyHabitLog } from "@/models/DailyHabitLog";
import { ProgramTemplate } from "@/models/ProgramTemplate";
import { ActivityEvent } from "@/models/ActivityEvent";
import { BlockedEmail } from "@/models/BlockedEmail";
import {
  getClientIp,
  invalidateCachePrefix,
  logActivityEvent,
  readJsonWithLimit,
} from "@/lib/security";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ uid: string }> }
) {
  try {
    const { isAdmin } = await requireAuth(req);
    if (!isAdmin) throw new Error("FORBIDDEN");

    const { uid } = await context.params;
    const user = await UserProfile.findOne({ uid }).lean();
    if (!user) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    const [
      completedWorkouts,
      totalWorkouts,
      habits,
      measurements,
      benchmarks,
      customPrograms,
      recentSessions,
      recentEvents,
      blockedEmail,
    ] = await Promise.all([
      WorkoutSessionLog.countDocuments({ uid, completed: true }),
      WorkoutSessionLog.countDocuments({ uid }),
      DailyHabitLog.countDocuments({ uid }),
      BodyMeasurement.countDocuments({ uid }),
      BenchmarkRetest.countDocuments({ uid }),
      ProgramTemplate.countDocuments({ ownerUid: uid, isSystem: false }),
      WorkoutSessionLog.find({ uid })
        .select(
          "programKey cycleNumber week dayId mode sessionDate durationMinutes sessionRpe completed updatedAt"
        )
        .sort({ updatedAt: -1 })
        .limit(15)
        .lean(),
      ActivityEvent.find({ uid }).sort({ createdAt: -1 }).limit(30).lean(),
      user.email ? BlockedEmail.findOne({ email: user.email.toLowerCase() }).lean() : null,
    ]);

    return NextResponse.json({
      user,
      counts: {
        completedWorkouts,
        totalWorkouts,
        habits,
        measurements,
        benchmarks,
        customPrograms,
      },
      recentSessions,
      recentEvents,
      isEmailBlocked: Boolean(blockedEmail),
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ uid: string }> }
) {
  try {
    const { isAdmin, uid: adminUid, email: adminEmail } = await requireAuth(req);
    if (!isAdmin) throw new Error("FORBIDDEN");
    const ip = getClientIp(req);

    const { uid } = await context.params;
    const body = await readJsonWithLimit<Record<string, unknown>>(req);

    const existing = await UserProfile.findOne({ uid }).lean();
    if (!existing) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    const updates: Record<string, unknown> = {};
    const unsetFields: Record<string, unknown> = {};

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
      if (body.isBanned) {
        const reason =
          typeof body.banReason === "string" && body.banReason.trim()
            ? body.banReason.trim().slice(0, 240)
            : "Suspended for policy or free-tier abuse violation";
        updates.banReason = reason;
        updates.bannedAt = new Date();
        updates.showOnLeaderboard = false;
      } else {
        unsetFields.banReason = "";
        unsetFields.bannedAt = "";
        unsetFields.cooldownUntil = "";
      }
    }

    if (typeof body.showOnLeaderboard === "boolean") {
      updates.showOnLeaderboard = body.showOnLeaderboard;
    }

    if (body.clearFlags === true) {
      updates.suspiciousFlagCount = 0;
      unsetFields.cooldownUntil = "";
      unsetFields.lastFlaggedAt = "";
    }

    const updateDoc: Record<string, unknown> = {};
    if (Object.keys(updates).length > 0) updateDoc.$set = updates;
    if (Object.keys(unsetFields).length > 0) updateDoc.$unset = unsetFields;

    const updated =
      Object.keys(updateDoc).length > 0
        ? await UserProfile.findOneAndUpdate({ uid }, updateDoc, {
            returnDocument: "after",
          }).lean()
        : existing;

    if (typeof body.isBanned === "boolean") {
      await setFirebaseUserDisabled(uid, body.isBanned);

      if (body.isBanned && body.blockEmail === true && existing.email) {
        await BlockedEmail.findOneAndUpdate(
          { email: existing.email.toLowerCase() },
          {
            $set: {
              email: existing.email.toLowerCase(),
              reason: (updates.banReason as string) || "Banned by admin",
              blockedBy: adminEmail,
            },
          },
          { upsert: true }
        );
      } else if (!body.isBanned && existing.email) {
        await BlockedEmail.deleteOne({ email: existing.email.toLowerCase() });
      }

      void logActivityEvent({
        uid,
        email: existing.email,
        ip,
        category: "admin",
        action: body.isBanned ? "user_banned" : "user_unbanned",
        severity: body.isBanned ? "high" : "info",
        summary: body.isBanned
          ? `Admin (${adminEmail}) banned ${existing.email}: ${updates.banReason}`
          : `Admin (${adminEmail}) unbanned ${existing.email}`,
      });
    } else if (body.clearFlags === true) {
      void logActivityEvent({
        uid,
        email: existing.email,
        ip,
        category: "admin",
        action: "flags_cleared",
        severity: "info",
        summary: `Admin (${adminEmail}) cleared suspicious activity flags for ${existing.email}`,
      });
    }

    invalidateCachePrefix("leaderboard:");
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
    const { isAdmin, uid: adminUid, email: adminEmail } = await requireAuth(req);
    if (!isAdmin) throw new Error("FORBIDDEN");
    const ip = getClientIp(req);

    const { uid } = await context.params;
    const action = req.nextUrl.searchParams.get("action") || "reset";
    const blockEmail = req.nextUrl.searchParams.get("blockEmail") === "true";

    const target = await UserProfile.findOne({ uid }).lean();
    if (!target) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    if (action === "delete" && uid === adminUid) {
      return NextResponse.json(
        { error: "Cannot delete your own admin account from here" },
        { status: 400 }
      );
    }

    const today = new Date().toISOString().slice(0, 10);

    await Promise.all([
      WorkoutSessionLog.deleteMany({ uid }),
      BodyMeasurement.deleteMany({ uid }),
      BenchmarkRetest.deleteMany({ uid }),
      DailyHabitLog.deleteMany({ uid }),
    ]);

    if (action === "delete") {
      await Promise.all([
        ProgramTemplate.deleteMany({ ownerUid: uid, isSystem: false }),
        ActivityEvent.deleteMany({ uid }),
        UserProfile.deleteOne({ uid }),
      ]);

      if (blockEmail && target.email) {
        await BlockedEmail.findOneAndUpdate(
          { email: target.email.toLowerCase() },
          {
            $set: {
              email: target.email.toLowerCase(),
              reason: "Account deleted & blocked by admin",
              blockedBy: adminEmail,
            },
          },
          { upsert: true }
        );
      }

      await deleteFirebaseUser(uid);

      void logActivityEvent({
        uid: adminUid,
        email: adminEmail,
        ip,
        category: "admin",
        action: "user_deleted",
        severity: "high",
        summary: `Admin (${adminEmail}) permanently deleted user ${target.email}${
          blockEmail ? " (email blocked)" : ""
        }`,
      });
    } else {
      await UserProfile.updateOne(
        { uid },
        {
          $set: {
            currentCycle: 1,
            startDate: today,
            scheduleOverrides: [],
          },
        }
      );

      void logActivityEvent({
        uid,
        email: target.email,
        ip,
        category: "admin",
        action: "admin_reset_user",
        severity: "warn",
        summary: `Admin (${adminEmail}) reset all progress for ${target.email}`,
      });
    }

    invalidateCachePrefix("leaderboard:");
    return NextResponse.json({ ok: true, action });
  } catch (err) {
    return handleApiError(err);
  }
}
