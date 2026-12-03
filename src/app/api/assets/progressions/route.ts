import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { ExerciseAsset, IExerciseAsset } from "@/models/ExerciseAsset";
import {
  canonicalizeExerciseSlug,
  inferClipType,
  inferProgressionLevel,
} from "@/lib/asset-taxonomy";
import { enforceRateLimit } from "@/lib/security";
import { handleApiError } from "@/lib/api-utils";

function difficultyToBaseLevel(difficulty?: string): number {
  if (difficulty === "beginner") return 2;
  if (difficulty === "advanced") return 4;
  return 3;
}

export async function GET(req: NextRequest) {
  try {
    await enforceRateLimit(req, {
      scope: "assets:progressions",
      limit: 120,
      windowMs: 60_000,
      l1Only: true,
    });
    if (!process.env.MONGODB_URI) {
      return NextResponse.json({ easier: [], harder: [], lateral: [] });
    }
    await connectDB();

    const sp = req.nextUrl.searchParams;
    const name = (sp.get("name") || "").trim();
    const bodyPart = (sp.get("bodyPart") || "").trim();
    const movementPattern = (sp.get("movementPattern") || "").trim();
    const primaryMuscle = (sp.get("primaryMuscle") || "").trim();
    const difficulty = (sp.get("difficulty") || "").trim();
    const requestedLevel = Number(sp.get("progressionLevel") || 0);
    const equipmentAccess = (sp.get("equipment") || "")
      .split(",")
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean);
    const excludedJoints = new Set(
      (sp.get("excludeJoints") || "")
        .split(",")
        .map((s) => s.trim().toLowerCase())
        .filter(Boolean)
    );

    const currentSlug = name ? canonicalizeExerciseSlug(name) : "";
    const currentLevel =
      requestedLevel >= 1 && requestedLevel <= 5
        ? requestedLevel
        : name
        ? inferProgressionLevel(
            name,
            (difficulty as "beginner" | "intermediate" | "advanced") || "intermediate",
            []
          )
        : difficultyToBaseLevel(difficulty);

    const orClauses: Record<string, unknown>[] = [];
    if (movementPattern && movementPattern !== "unknown") {
      orClauses.push({ movementPattern });
    }
    if (primaryMuscle) {
      orClauses.push({ primaryMuscle });
    }
    if (bodyPart && bodyPart !== "All") {
      orClauses.push({ bodyPart });
    }

    const filter: Record<string, unknown> = {
      duplicateOf: { $exists: false },
      needsReview: { $ne: true },
      clipType: { $nin: ["circuit", "mobility_flow", "exclude"] },
      ...(orClauses.length > 0 ? { $or: orClauses } : {}),
    };

    const docs = (await ExerciseAsset.find(filter)
      .limit(280)
      .lean()) as unknown as IExerciseAsset[];

    // Deduplicate canonically (prefer mp4) and score relatedness
    const bySlug = new Map<
      string,
      {
        doc: IExerciseAsset;
        level: number;
        relevance: number;
        jointCaution?: string;
      }
    >();

    const targetEqSet = new Set(equipmentAccess);

    for (const doc of docs) {
      if ((doc.clipType || inferClipType(doc.name, doc.movementPattern)) !== "single") {
        continue;
      }
      const slug = doc.canonicalSlug || canonicalizeExerciseSlug(doc.name);
      if (currentSlug && slug === currentSlug) continue;

      const level =
        doc.progressionLevel ||
        inferProgressionLevel(doc.name, doc.difficulty, doc.equipment || []);

      const stress = (doc.jointStress || []).map((j) => j.toLowerCase());
      const badJoints = stress.filter((j) => excludedJoints.has(j));
      if (badJoints.length > 0) continue;

      let relevance = 0;
      if (movementPattern && doc.movementPattern === movementPattern) relevance += 45;
      if (primaryMuscle && doc.primaryMuscle === primaryMuscle) relevance += 35;
      if (bodyPart && doc.bodyPart === bodyPart) relevance += 15;
      if (
        targetEqSet.size === 0 ||
        (doc.equipment || []).some((e) => targetEqSet.has(e.toLowerCase())) ||
        (doc.equipment || []).includes("bodyweight")
      ) {
        relevance += 20;
      }
      if (doc.format === "mp4") relevance += 5;

      const existing = bySlug.get(slug);
      if (!existing || relevance > existing.relevance) {
        bySlug.set(slug, { doc, level, relevance });
      }
    }

    const all = Array.from(bySlug.values());
    const toDto = (entry: (typeof all)[number]) => ({
      _id: String(entry.doc._id || entry.doc.publicId),
      name: entry.doc.name,
      bodyPart: entry.doc.bodyPart,
      primaryMuscle: entry.doc.primaryMuscle,
      secondaryMuscles: entry.doc.secondaryMuscles,
      movementPattern: entry.doc.movementPattern,
      equipment: entry.doc.equipment,
      difficulty: entry.doc.difficulty,
      progressionLevel: entry.level,
      metricType: entry.doc.metricType,
      formCues: entry.doc.formCues,
      jointStress: entry.doc.jointStress,
      format: entry.doc.format,
      url: entry.doc.url,
    });

    const easier = all
      .filter(
        (x) =>
          x.level < currentLevel ||
          (currentLevel <= 2 && x.doc.difficulty === "beginner" && x.level <= currentLevel)
      )
      .sort((a, b) => b.level - a.level || b.relevance - a.relevance)
      .slice(0, 6)
      .map(toDto);

    const harder = all
      .filter(
        (x) =>
          x.level > currentLevel ||
          (currentLevel >= 4 && x.doc.difficulty === "advanced" && x.level >= currentLevel)
      )
      .sort((a, b) => a.level - b.level || b.relevance - a.relevance)
      .slice(0, 6)
      .map(toDto);

    const lateral = all
      .filter((x) => x.level === currentLevel)
      .sort((a, b) => b.relevance - a.relevance)
      .slice(0, 6)
      .map(toDto);

    return NextResponse.json(
      {
        currentLevel,
        easier,
        harder,
        lateral,
      },
      {
        headers: {
          "Cache-Control": "public, s-maxage=60, stale-while-revalidate=120",
        },
      }
    );
  } catch (err) {
    return handleApiError(err);
  }
}
