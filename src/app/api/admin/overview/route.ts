import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/firebase-admin";
import { handleApiError } from "@/lib/api-utils";
import { UserProfile } from "@/models/UserProfile";
import { WorkoutSessionLog } from "@/models/WorkoutSessionLog";
import { ExerciseAsset } from "@/models/ExerciseAsset";

export async function GET(req: NextRequest) {
  try {
    const { isAdmin } = await requireAuth(req);
    if (!isAdmin) throw new Error("FORBIDDEN");

    const sevenDaysAgo = new Date(Date.now() - 7 * 86400000);

    const [
      totalUsers,
      bannedUsers,
      totalCompletedWorkouts,
      totalAssets,
      activeUids,
    ] = await Promise.all([
      UserProfile.countDocuments({}),
      UserProfile.countDocuments({ isBanned: true }),
      WorkoutSessionLog.countDocuments({ completed: true }),
      ExerciseAsset.countDocuments({}),
      WorkoutSessionLog.distinct("uid", { updatedAt: { $gte: sevenDaysAgo } }),
    ]);

    return NextResponse.json({
      stats: {
        totalUsers,
        activeUsers7d: activeUids.length,
        bannedUsers,
        totalCompletedWorkouts,
        totalAssets,
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}
