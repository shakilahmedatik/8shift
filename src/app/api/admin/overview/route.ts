import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/firebase-admin";
import { handleApiError } from "@/lib/api-utils";
import { UserProfile } from "@/models/UserProfile";
import { WorkoutSessionLog } from "@/models/WorkoutSessionLog";
import { ExerciseAsset } from "@/models/ExerciseAsset";
import { ActivityEvent } from "@/models/ActivityEvent";

export async function GET(req: NextRequest) {
  try {
    const { isAdmin } = await requireAuth(req);
    if (!isAdmin) throw new Error("FORBIDDEN");

    const sevenDaysAgo = new Date(Date.now() - 7 * 86400000);
    const oneDayAgo = new Date(Date.now() - 86400000);

    const [
      totalUsers,
      bannedUsers,
      flaggedUsers,
      totalCompletedWorkouts,
      totalAssets,
      activeUids,
      securityEvents24h,
      recentEvents,
    ] = await Promise.all([
      UserProfile.countDocuments({}),
      UserProfile.countDocuments({ isBanned: true }),
      UserProfile.countDocuments({ suspiciousFlagCount: { $gt: 0 } }),
      WorkoutSessionLog.countDocuments({ completed: true }),
      ExerciseAsset.countDocuments({}),
      UserProfile.distinct("uid", { lastActiveAt: { $gte: sevenDaysAgo } }),
      ActivityEvent.countDocuments({
        severity: { $in: ["warn", "high"] },
        createdAt: { $gte: oneDayAgo },
      }),
      ActivityEvent.find({})
        .sort({ createdAt: -1 })
        .limit(40)
        .lean(),
    ]);

    return NextResponse.json({
      stats: {
        totalUsers,
        activeUsers7d: activeUids.length,
        bannedUsers,
        flaggedUsers,
        totalCompletedWorkouts,
        totalAssets,
        securityEvents24h,
      },
      recentEvents,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
