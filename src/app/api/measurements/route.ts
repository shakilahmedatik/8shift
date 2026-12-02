import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/firebase-admin";
import { handleApiError } from "@/lib/api-utils";
import { BodyMeasurement } from "@/models/BodyMeasurement";

export async function GET(req: NextRequest) {
  try {
    const { uid } = await requireAuth(req);
    const measurements = await BodyMeasurement.find({ uid })
      .sort({ week: 1, date: 1 })
      .lean();
    return NextResponse.json({ measurements });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const { uid } = await requireAuth(req);
    const body = await req.json();

    const measurement = await BodyMeasurement.create({
      uid,
      date: body.date || new Date().toISOString().slice(0, 10),
      week: Math.max(1, Math.min(52, Number(body.week) || 1)),
      weightKg: body.weightKg !== undefined && body.weightKg !== "" ? Number(body.weightKg) : undefined,
      waistCm: body.waistCm !== undefined && body.waistCm !== "" ? Number(body.waistCm) : undefined,
      chestCm: body.chestCm !== undefined && body.chestCm !== "" ? Number(body.chestCm) : undefined,
      armsCm: body.armsCm !== undefined && body.armsCm !== "" ? Number(body.armsCm) : undefined,
      thighsCm: body.thighsCm !== undefined && body.thighsCm !== "" ? Number(body.thighsCm) : undefined,
      bodyFatPct:
        body.bodyFatPct !== undefined && body.bodyFatPct !== ""
          ? Number(body.bodyFatPct)
          : undefined,
      notes: body.notes || "",
    });

    return NextResponse.json({ measurement }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const { uid } = await requireAuth(req);
    const id = req.nextUrl.searchParams.get("id");
    if (!id) {
      return NextResponse.json({ error: "Missing measurement id" }, { status: 400 });
    }
    await BodyMeasurement.deleteOne({ _id: id, uid });
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
