import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/firebase-admin";
import { handleApiError } from "@/lib/api-utils";
import { ExerciseAsset, AssetFormat } from "@/models/ExerciseAsset";
import { enrichAssetDeterministically } from "@/lib/asset-taxonomy";

function resolveFormat(requested: string | undefined, url: string): AssetFormat {
  if (requested === "mp4" || requested === "gif" || requested === "jpg" || requested === "png") {
    return requested;
  }
  const lower = url.toLowerCase();
  if (lower.endsWith(".mp4")) return "mp4";
  if (lower.endsWith(".png")) return "png";
  if (lower.endsWith(".jpg") || lower.endsWith(".jpeg")) return "jpg";
  return "gif";
}

export async function POST(req: NextRequest) {
  try {
    const { isAdmin } = await requireAuth(req);
    if (!isAdmin) throw new Error("FORBIDDEN");

    const body = await req.json();
    const url = (body.url || "").trim();
    const rawName = (body.name || "").trim();
    const bodyPart = (body.bodyPart || "Uncertain").trim();
    const format = resolveFormat(body.format, url);
    const resourceType = format === "mp4" ? "video" : "image";

    if (!url || !rawName) {
      return NextResponse.json({ error: "Name and URL are required" }, { status: 400 });
    }

    const enriched = enrichAssetDeterministically(`${rawName}.${format}`, bodyPart);
    const publicId =
      body.publicId?.trim() ||
      `external/${bodyPart.toLowerCase()}/${enriched.cleanName
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")}-${Date.now()}`;

    const asset = await ExerciseAsset.create({
      name: enriched.cleanName,
      canonicalSlug: enriched.canonicalSlug,
      filename: body.filename || `${enriched.cleanName}.${format}`,
      aliases: Array.isArray(body.aliases) ? body.aliases : enriched.aliases,
      bodyPart: enriched.correctedBodyPart || bodyPart,
      primaryMuscle: body.primaryMuscle || enriched.primaryMuscle,
      secondaryMuscles: Array.isArray(body.secondaryMuscles)
        ? body.secondaryMuscles
        : enriched.secondaryMuscles,
      movementPattern: body.movementPattern || enriched.movementPattern,
      equipment: Array.isArray(body.equipment) ? body.equipment : enriched.equipment,
      difficulty: body.difficulty || enriched.difficulty,
      progressionLevel:
        typeof body.progressionLevel === "number"
          ? body.progressionLevel
          : enriched.progressionLevel,
      clipType: body.clipType || enriched.clipType,
      isCanonicalPrimary: true,
      environment: body.environment || enriched.environment,
      metricType: body.metricType || enriched.metricType,
      isUnilateral:
        typeof body.isUnilateral === "boolean"
          ? body.isUnilateral
          : enriched.isUnilateral,
      jointStress: Array.isArray(body.jointStress)
        ? body.jointStress
        : enriched.jointStress,
      formCues: Array.isArray(body.formCues) ? body.formCues : enriched.formCues,
      resourceType,
      format,
      url,
      publicId,
      bytes: Number(body.bytes) || 0,
      source: body.source === "cloudinary" ? "cloudinary" : "external",
      tags: Array.isArray(body.tags)
        ? body.tags
        : [...enriched.tags, "custom"],
      aiTagged: false,
      needsReview: enriched.needsReview,
    });

    return NextResponse.json({ asset }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
