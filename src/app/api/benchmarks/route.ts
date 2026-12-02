import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/firebase-admin";
import { handleApiError } from "@/lib/api-utils";
import { BenchmarkRetest } from "@/models/BenchmarkRetest";

export async function GET(req: NextRequest) {
  try {
    const { uid } = await requireAuth(req);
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
    const body = await req.json();
    const stage = body.stage === "week8" ? "week8" : "week1";

    const updated = await BenchmarkRetest.findOneAndUpdate(
      { uid, stage },
      {
        $set: {
          uid,
          stage,
          pushups60s: body.pushups60s !== undefined && body.pushups60s !== "" ? Number(body.pushups60s) : undefined,
          squats60s: body.squats60s !== undefined && body.squats60s !== "" ? Number(body.squats60s) : undefined,
          plankMaxSec: body.plankMaxSec !== undefined && body.plankMaxSec !== "" ? Number(body.plankMaxSec) : undefined,
          row8rmKg: body.row8rmKg !== undefined && body.row8rmKg !== "" ? Number(body.row8rmKg) : undefined,
          recordedDate: body.recordedDate || new Date().toISOString().slice(0, 10),
          notes: body.notes || "",
        },
      },
      { upsert: true, returnDocument: "after" }
    ).lean();

    return NextResponse.json({ benchmark: updated });
  } catch (err) {
    return handleApiError(err);
  }
}
