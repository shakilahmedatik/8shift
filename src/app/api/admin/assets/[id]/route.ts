import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/firebase-admin";
import { handleApiError } from "@/lib/api-utils";
import { ExerciseAsset } from "@/models/ExerciseAsset";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { isAdmin } = await requireAuth(req);
    if (!isAdmin) throw new Error("FORBIDDEN");

    const { id } = await context.params;
    const body = await req.json();

    const updates: Record<string, unknown> = {};
    if (typeof body.name === "string") updates.name = body.name.trim();
    if (typeof body.bodyPart === "string") updates.bodyPart = body.bodyPart.trim();
    if (typeof body.url === "string") updates.url = body.url.trim();
    if (
      body.format === "gif" ||
      body.format === "mp4" ||
      body.format === "jpg" ||
      body.format === "png"
    ) {
      updates.format = body.format;
      updates.resourceType = body.format === "mp4" ? "video" : "image";
    }
    if (Array.isArray(body.tags)) updates.tags = body.tags;
    if (Array.isArray(body.equipment)) updates.equipment = body.equipment;
    if (Array.isArray(body.formCues)) updates.formCues = body.formCues;
    if (Array.isArray(body.jointStress)) updates.jointStress = body.jointStress;
    if (typeof body.primaryMuscle === "string") updates.primaryMuscle = body.primaryMuscle;
    if (typeof body.movementPattern === "string") updates.movementPattern = body.movementPattern;
    if (
      body.difficulty === "beginner" ||
      body.difficulty === "intermediate" ||
      body.difficulty === "advanced"
    ) {
      updates.difficulty = body.difficulty;
    }
    if (typeof body.needsReview === "boolean") updates.needsReview = body.needsReview;

    const asset = await ExerciseAsset.findByIdAndUpdate(
      id,
      { $set: updates },
      { returnDocument: "after" }
    ).lean();

    if (!asset) {
      return NextResponse.json({ error: "Asset not found" }, { status: 404 });
    }

    return NextResponse.json({ asset });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { isAdmin } = await requireAuth(req);
    if (!isAdmin) throw new Error("FORBIDDEN");

    const { id } = await context.params;
    await ExerciseAsset.findByIdAndDelete(id);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
