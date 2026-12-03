import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/firebase-admin";
import { handleApiError } from "@/lib/api-utils";
import { DailyHabitLog } from "@/models/DailyHabitLog";
import { enforceRateLimit, readJsonWithLimit } from "@/lib/security";

export async function GET(req: NextRequest) {
  try {
    const { uid } = await requireAuth(req);
    await enforceRateLimit(req, {
      scope: "habits:get",
      identifier: uid,
      limit: 90,
      windowMs: 60_000,
      l1Only: true,
      uid,
    });

    const daysParam = Number(req.nextUrl.searchParams.get("days") || "84");
    const limitDays = Math.max(7, Math.min(365, Number.isFinite(daysParam) ? daysParam : 84));

    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() - limitDays);
    const cutoffStr = cutoff.toISOString().slice(0, 10);

    const logs = await DailyHabitLog.find({
      uid,
      date: { $gte: cutoffStr },
    })
      .sort({ date: -1 })
      .lean();

    return NextResponse.json({ habits: logs });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const { uid } = await requireAuth(req);
    await enforceRateLimit(req, {
      scope: "habits:post",
      identifier: uid,
      limit: 60,
      windowMs: 60_000,
      uid,
    });

    const body = await readJsonWithLimit<Record<string, unknown>>(req);
    const date =
      typeof body.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(body.date)
        ? body.date
        : new Date().toISOString().slice(0, 10);

    const proteinHits = Boolean(body.proteinHits);
    const carbsPortioned = Boolean(body.carbsPortioned);
    const waterLiters = Math.max(0, Math.min(15, Number(body.waterLiters) || 0));
    const sleepHours = Math.max(0, Math.min(24, Number(body.sleepHours) || 0));
    const steps = Math.max(0, Math.min(100000, Math.round(Number(body.steps) || 0)));
    const notes = typeof body.notes === "string" ? body.notes.slice(0, 300) : "";

    const updated = await DailyHabitLog.findOneAndUpdate(
      { uid, date },
      {
        $set: {
          uid,
          date,
          proteinHits,
          carbsPortioned,
          waterLiters,
          sleepHours,
          steps,
          notes,
        },
      },
      { upsert: true, returnDocument: "after" }
    ).lean();

    return NextResponse.json({ habit: updated });
  } catch (err) {
    return handleApiError(err);
  }
}
