import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/firebase-admin";
import { handleApiError } from "@/lib/api-utils";
import { ExerciseAsset, AssetFormat } from "@/models/ExerciseAsset";
import { enrichAssetDeterministically } from "@/lib/asset-taxonomy";
import { invalidateCachePrefix, readJsonWithLimit } from "@/lib/security";
import { isSafeHttpUrl } from "@/lib/validation";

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

    const body = await readJsonWithLimit<Record<string, unknown>>(req);
    const url = typeof body.url === "string" ? body.url.trim() : "";
    const rawName = typeof body.name === "string" ? body.name.trim().slice(0, 120) : "";
    const bodyPart =
      typeof body.bodyPart === "string" ? body.bodyPart.trim().slice(0, 40) : "Uncertain";
    const format = resolveFormat(
      typeof body.format === "string" ? body.format : undefined,
      url
    );
    const resourceType = format === "mp4" ? "video" : "image";

    if (!url || !rawName || !isSafeHttpUrl(url)) {
      return NextResponse.json(
        { error: "Valid name and HTTPS URL are required" },
        { status: 400 }
      );
    }

    const enriched = enrichAssetDeterministically(`${rawName}.${format}`, bodyPart);
    const publicId =
      (typeof body.publicId === "string" && body.publicId.trim()) ||
      `external/${bodyPart.toLowerCase()}/${enriched.cleanName
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")}-${Date.now()}`;

    const asset = await ExerciseAsset.create({
      name: enriched.cleanName,
      canonicalSlug: enriched.canonicalSlug,
      filename:
        typeof body.filename === "string" && body.filename.trim()
          ? body.filename.trim()
          : `${enriched.cleanName}.${format}`,
      aliases: Array.isArray(body.aliases)
        ? body.aliases.filter((x): x is string => typeof x === "string")
        : enriched.aliases,
      bodyPart: enriched.correctedBodyPart || bodyPart,
      primaryMuscle:
        typeof body.primaryMuscle === "string" && body.primaryMuscle.trim()
          ? body.primaryMuscle.trim()
          : enriched.primaryMuscle,
      secondaryMuscles: Array.isArray(body.secondaryMuscles)
        ? body.secondaryMuscles.filter((x): x is string => typeof x === "string")
        : enriched.secondaryMuscles,
      movementPattern:
        typeof body.movementPattern === "string"
          ? body.movementPattern
          : enriched.movementPattern,
      equipment: Array.isArray(body.equipment)
        ? body.equipment.filter((x): x is string => typeof x === "string")
        : enriched.equipment,
      difficulty:
        body.difficulty === "beginner" ||
        body.difficulty === "intermediate" ||
        body.difficulty === "advanced"
          ? body.difficulty
          : enriched.difficulty,
      progressionLevel:
        typeof body.progressionLevel === "number"
          ? body.progressionLevel
          : enriched.progressionLevel,
      clipType:
        body.clipType === "single" ||
        body.clipType === "circuit" ||
        body.clipType === "mobility_flow" ||
        body.clipType === "exclude"
          ? body.clipType
          : enriched.clipType,
      isCanonicalPrimary: true,
      environment:
        body.environment === "home" ||
        body.environment === "gym" ||
        body.environment === "both"
          ? body.environment
          : enriched.environment,
      metricType:
        body.metricType === "weight_reps" ||
        body.metricType === "reps" ||
        body.metricType === "seconds" ||
        body.metricType === "distance"
          ? body.metricType
          : enriched.metricType,
      isUnilateral:
        typeof body.isUnilateral === "boolean"
          ? body.isUnilateral
          : enriched.isUnilateral,
      jointStress: Array.isArray(body.jointStress)
        ? body.jointStress.filter((x): x is string => typeof x === "string")
        : enriched.jointStress,
      formCues: Array.isArray(body.formCues)
        ? body.formCues.filter((x): x is string => typeof x === "string")
        : enriched.formCues,
      resourceType,
      format,
      url,
      publicId,
      bytes: Number(body.bytes) || 0,
      source: body.source === "cloudinary" ? "cloudinary" : "external",
      tags: Array.isArray(body.tags)
        ? body.tags.filter((x): x is string => typeof x === "string")
        : [...enriched.tags, "custom"],
      aiTagged: false,
      needsReview: enriched.needsReview,
    });

    invalidateCachePrefix("assets:generator-pool");
    return NextResponse.json({ asset }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
