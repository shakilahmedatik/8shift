import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/firebase-admin";
import { handleApiError } from "@/lib/api-utils";
import { UserProfile } from "@/models/UserProfile";
import { WorkoutSessionLog } from "@/models/WorkoutSessionLog";
import { DailyHabitLog } from "@/models/DailyHabitLog";
import { BodyMeasurement } from "@/models/BodyMeasurement";
import { ProgramTemplate } from "@/models/ProgramTemplate";
import { escapeRegex, sanitizeSearchQuery } from "@/lib/validation";

export async function GET(req: NextRequest) {
  try {
    const { isAdmin } = await requireAuth(req);
    if (!isAdmin) throw new Error("FORBIDDEN");

    const q = sanitizeSearchQuery(req.nextUrl.searchParams.get("q"));
    const statusFilter = (req.nextUrl.searchParams.get("filter") || "all").toLowerCase();

    const filter: Record<string, unknown> = {};
    if (q) {
      const safeQ = escapeRegex(q);
      filter.$or = [
        { email: { $regex: safeQ, $options: "i" } },
        { displayName: { $regex: safeQ, $options: "i" } },
        { uid: { $regex: safeQ, $options: "i" } },
      ];
    }
    if (statusFilter === "banned") {
      filter.isBanned = true;
    } else if (statusFilter === "flagged") {
      filter.suspiciousFlagCount = { $gt: 0 };
    } else if (statusFilter === "active7d") {
      filter.lastActiveAt = { $gte: new Date(Date.now() - 7 * 86400000) };
    }

    const users = await UserProfile.find(filter)
      .sort({ lastActiveAt: -1, createdAt: -1 })
      .limit(100)
      .lean();

    const uids = users.map((u) => u.uid);

    const [workoutCounts, habitCounts, measurementCounts, programCounts] =
      uids.length > 0
        ? await Promise.all([
            WorkoutSessionLog.aggregate([
              { $match: { uid: { $in: uids }, completed: true } },
              { $group: { _id: "$uid", count: { $sum: 1 } } },
            ]),
            DailyHabitLog.aggregate([
              { $match: { uid: { $in: uids } } },
              { $group: { _id: "$uid", count: { $sum: 1 } } },
            ]),
            BodyMeasurement.aggregate([
              { $match: { uid: { $in: uids } } },
              { $group: { _id: "$uid", count: { $sum: 1 } } },
            ]),
            ProgramTemplate.aggregate([
              { $match: { ownerUid: { $in: uids }, isSystem: false } },
              { $group: { _id: "$ownerUid", count: { $sum: 1 } } },
            ]),
          ])
        : [[], [], [], []];

    const toMap = (rows: { _id: string; count: number }[]) => {
      const m = new Map<string, number>();
      for (const r of rows) m.set(r._id, r.count);
      return m;
    };

    const wMap = toMap(workoutCounts);
    const hMap = toMap(habitCounts);
    const mMap = toMap(measurementCounts);
    const pMap = toMap(programCounts);

    const enriched = users.map((u) => ({
      ...u,
      completedWorkouts: wMap.get(u.uid) || 0,
      habitCount: hMap.get(u.uid) || 0,
      measurementCount: mMap.get(u.uid) || 0,
      customProgramCount: pMap.get(u.uid) || 0,
    }));

    return NextResponse.json({ users: enriched });
  } catch (err) {
    return handleApiError(err);
  }
}
