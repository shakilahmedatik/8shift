import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/firebase-admin";
import { handleApiError } from "@/lib/api-utils";
import { UserProfile } from "@/models/UserProfile";
import { WorkoutSessionLog } from "@/models/WorkoutSessionLog";

export async function GET(req: NextRequest) {
  try {
    const { isAdmin } = await requireAuth(req);
    if (!isAdmin) throw new Error("FORBIDDEN");

    const q = (req.nextUrl.searchParams.get("q") || "").trim();
    const filter: Record<string, unknown> = {};
    if (q) {
      filter.$or = [
        { email: { $regex: q, $options: "i" } },
        { displayName: { $regex: q, $options: "i" } },
      ];
    }

    const [users, workoutCounts] = await Promise.all([
      UserProfile.find(filter).sort({ createdAt: -1 }).limit(100).lean(),
      WorkoutSessionLog.aggregate([
        { $match: { completed: true } },
        { $group: { _id: "$uid", count: { $sum: 1 } } },
      ]),
    ]);

    const countMap = new Map<string, number>();
    for (const row of workoutCounts) {
      countMap.set(row._id, row.count);
    }

    const enriched = users.map((u) => ({
      ...u,
      completedWorkouts: countMap.get(u.uid) || 0,
    }));

    return NextResponse.json({ users: enriched });
  } catch (err) {
    return handleApiError(err);
  }
}
