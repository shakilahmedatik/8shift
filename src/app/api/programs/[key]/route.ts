import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/firebase-admin";
import { handleApiError } from "@/lib/api-utils";
import { ProgramTemplate } from "@/models/ProgramTemplate";
import {
  enforceRateLimit,
  invalidateCachePrefix,
  readJsonWithLimit,
} from "@/lib/security";
import { validateProgramDays } from "@/lib/validation";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ key: string }> }
) {
  try {
    const { key } = await context.params;
    const { uid, isAdmin } = await requireAuth(req);

    const program = await ProgramTemplate.findOne({ key }).lean();
    if (!program) {
      return NextResponse.json({ error: "Program not found" }, { status: 404 });
    }

    if (!program.isSystem && program.ownerUid !== uid && !isAdmin) {
      throw new Error("FORBIDDEN");
    }

    return NextResponse.json({ program });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ key: string }> }
) {
  try {
    const { key } = await context.params;
    const { uid, isAdmin } = await requireAuth(req);
    await enforceRateLimit(req, {
      scope: "programs:patch",
      identifier: uid,
      limit: 60,
      windowMs: 60_000,
      uid,
    });

    const existing = await ProgramTemplate.findOne({ key }).lean();
    if (!existing) {
      return NextResponse.json({ error: "Program not found" }, { status: 404 });
    }

    if (existing.isSystem && !isAdmin) {
      throw new Error("FORBIDDEN");
    }
    if (!existing.isSystem && existing.ownerUid !== uid && !isAdmin) {
      throw new Error("FORBIDDEN");
    }

    const body = await readJsonWithLimit<Record<string, unknown>>(req);
    const updates: Record<string, unknown> = {};
    if (typeof body.name === "string" && body.name.trim()) {
      updates.name = body.name.trim().slice(0, 100);
    }
    if (typeof body.description === "string") {
      updates.description = body.description.trim().slice(0, 500);
    }
    if (
      body.difficulty === "beginner" ||
      body.difficulty === "intermediate" ||
      body.difficulty === "advanced"
    ) {
      updates.difficulty = body.difficulty;
    }
    if (
      typeof body.trackCategory === "string" &&
      [
        "transformation",
        "hypertrophy",
        "strength",
        "calisthenics",
        "conditioning",
        "mobility",
        "custom",
      ].includes(body.trackCategory)
    ) {
      updates.trackCategory = body.trackCategory;
    }
    if (typeof body.weeks === "number" && body.weeks >= 1 && body.weeks <= 52) {
      updates.weeks = Math.floor(body.weeks);
    }
    if (body.days !== undefined) {
      const daysCheck = validateProgramDays(body.days);
      if (!daysCheck.ok) {
        return NextResponse.json({ error: daysCheck.error }, { status: 400 });
      }
      const arr = body.days as unknown[];
      updates.days = arr;
      updates.daysPerWeek = arr.length;
    }

    const updated = await ProgramTemplate.findOneAndUpdate(
      { key },
      { $set: updates },
      { returnDocument: "after" }
    ).lean();

    if (existing.isSystem) {
      invalidateCachePrefix("programs:system");
    }

    return NextResponse.json({ program: updated });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ key: string }> }
) {
  try {
    const { key } = await context.params;
    const { uid, isAdmin } = await requireAuth(req);
    await enforceRateLimit(req, {
      scope: "programs:delete",
      identifier: uid,
      limit: 60,
      windowMs: 60_000,
      uid,
    });

    const existing = await ProgramTemplate.findOne({ key }).lean();
    if (!existing) {
      return NextResponse.json({ error: "Program not found" }, { status: 404 });
    }
    if (existing.isSystem) {
      return NextResponse.json(
        { error: "System programs cannot be deleted" },
        { status: 400 }
      );
    }
    if (existing.ownerUid !== uid && !isAdmin) {
      throw new Error("FORBIDDEN");
    }

    await ProgramTemplate.deleteOne({ key });
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
