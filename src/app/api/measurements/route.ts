import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/firebase-admin";
import { handleApiError } from "@/lib/api-utils";
import { BodyMeasurement } from "@/models/BodyMeasurement";
import {
  enforceRateLimit,
  getClientIp,
  logActivityEvent,
  readJsonWithLimit,
} from "@/lib/security";
import { validateMeasurementPayload } from "@/lib/validation";

export async function GET(req: NextRequest) {
  try {
    const { uid } = await requireAuth(req);
    await enforceRateLimit(req, {
      scope: "measurements:get",
      identifier: uid,
      limit: 90,
      windowMs: 60_000,
      l1Only: true,
      uid,
    });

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
    const { uid, email } = await requireAuth(req);
    const ip = getClientIp(req);

    await enforceRateLimit(req, {
      scope: "measurements:post",
      identifier: uid,
      limit: 60,
      windowMs: 60_000,
      uid,
      email,
    });

    const existingCount = await BodyMeasurement.countDocuments({ uid });
    if (existingCount >= 500) {
      return NextResponse.json(
        { error: "Maximum 500 measurement entries reached. Delete older entries first." },
        { status: 400 }
      );
    }

    const rawBody = await readJsonWithLimit(req);
    const validated = validateMeasurementPayload(rawBody);
    if (!validated.ok) {
      if (validated.suspicious) {
        void logActivityEvent({
          uid,
          email,
          ip,
          category: "security",
          action: "payload_rejected",
          severity: "warn",
          summary: `Rejected invalid measurement payload: ${validated.error}`,
        });
      }
      return NextResponse.json({ error: validated.error }, { status: 400 });
    }

    const measurement = await BodyMeasurement.create({
      uid,
      ...validated.data,
    });

    return NextResponse.json({ measurement }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const { uid } = await requireAuth(req);
    await enforceRateLimit(req, {
      scope: "measurements:delete",
      identifier: uid,
      limit: 60,
      windowMs: 60_000,
      uid,
    });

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
