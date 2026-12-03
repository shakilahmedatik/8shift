import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/firebase-admin";
import { handleApiError } from "@/lib/api-utils";
import { BenchmarkRetest } from "@/models/BenchmarkRetest";
import {
  enforceRateLimit,
  invalidateCachePrefix,
  readJsonWithLimit,
} from "@/lib/security";

function clampOptNumber(v: unknown, min: number, max: number): number | undefined {
  if (v === undefined || v === null || v === "") return undefined;
  const n = Number(v);
  if (!Number.isFinite(n)) return undefined;
  return Math.max(min, Math.min(max, Math.round(n * 100) / 100));
}

export async function GET(req: NextRequest) {
  try {
    const { uid } = await requireAuth(req);
    await enforceRateLimit(req, {
      scope: "benchmarks:get",
      identifier: uid,
      limit: 90,
      windowMs: 60_000,
      l1Only: true,
      uid,
    });

    const benchmarks = await BenchmarkRetest.find({ uid }).lean();
    const week1 = benchmarks.find((b) => b.stage === "week1") || null;
    const week8 = benchmarks.find((b) => b.stage === "week8") || null;
    return NextResponse.json({ week1, week8 });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const { uid } = await requireAuth(req);
    await enforceRateLimit(req, {
      scope: "benchmarks:post",
      identifier: uid,
      limit: 60,
      windowMs: 60_000,
      uid,
    });

    const body = await readJsonWithLimit<Record<string, unknown>>(req);
    const stage = body.stage === "week8" ? "week8" : "week1";

    const updated = await BenchmarkRetest.findOneAndUpdate(
      { uid, stage },
      {
        $set: {
          uid,
          stage,
          pushups60s: clampOptNumber(body.pushups60s, 0, 500),
          squats60s: clampOptNumber(body.squats60s, 0, 500),
          plankMaxSec: clampOptNumber(body.plankMaxSec, 0, 3600),
          row8rmKg: clampOptNumber(body.row8rmKg, 0, 500),
          recordedDate:
            typeof body.recordedDate === "string" && /^\d{4}-\d{2}-\d{2}$/.test(body.recordedDate)
              ? body.recordedDate
              : new Date().toISOString().slice(0, 10),
          notes: typeof body.notes === "string" ? body.notes.slice(0, 300) : "",
        },
      },
      { upsert: true, returnDocument: "after" }
    ).lean();

    invalidateCachePrefix("leaderboard:");

    return NextResponse.json({ benchmark: updated });
  } catch (err) {
    return handleApiError(err);
  }
}
