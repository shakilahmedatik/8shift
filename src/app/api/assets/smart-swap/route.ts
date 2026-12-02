import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { ExerciseAsset } from "@/models/ExerciseAsset";
import { rankSmartSwaps, RankedSwapResult, SwapCandidate } from "@/lib/smart-swap";
import { canonicalizeExerciseSlug, inferClipType } from "@/lib/asset-taxonomy";

export async function GET(req: NextRequest) {
  try {
    if (!process.env.MONGODB_URI) {
      return NextResponse.json({ swaps: [] });
    }
    await connectDB();

    const sp = req.nextUrl.searchParams;
    const bodyPart = (sp.get("bodyPart") || "").trim();
    const movementPattern = (sp.get("movementPattern") || "").trim();
    const primaryMuscle = (sp.get("primaryMuscle") || "").trim();
    const q = (sp.get("q") || "").trim();
    const stage = (sp.get("stage") || "").trim() as
      | "beginner"
      | "intermediate"
      | "advanced"
      | "";
    const preferredMode = (sp.get("mode") || "").trim() as "home" | "gym" | "";
    const jointSafeOnly = sp.get("jointSafeOnly") !== "false";

    const equipmentAccess = (sp.get("equipment") || "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    const excludedJoints = (sp.get("excludeJoints") || "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);

    const filter: Record<string, unknown> = {
      duplicateOf: { $exists: false },
      needsReview: { $ne: true },
      clipType: { $nin: ["circuit", "mobility_flow", "exclude"] },
    };

    if (q) {
      filter.$or = [
        { name: { $regex: q, $options: "i" } },
        { aliases: { $regex: q, $options: "i" } },
        { primaryMuscle: { $regex: q, $options: "i" } },
        { equipment: { $regex: q, $options: "i" } },
      ];
    } else if (bodyPart && bodyPart !== "All") {
      const orClauses: Record<string, unknown>[] = [{ bodyPart }];
      if (movementPattern && movementPattern !== "unknown") {
        orClauses.push({ movementPattern });
      }
      if (primaryMuscle) {
        orClauses.push({ primaryMuscle });
      }
      filter.$or = orClauses;
    }

    const rawCandidates = (await ExerciseAsset.find(filter)
      .limit(240)
      .lean()) as unknown as SwapCandidate[];

    const singleCandidates = rawCandidates.filter(
      (c) => (c.clipType || inferClipType(c.name, c.movementPattern)) === "single"
    );

    const ranked = rankSmartSwaps(singleCandidates, {
      bodyPart,
      movementPattern,
      primaryMuscle,
      equipmentAccess,
      excludedJoints,
      experienceLevel: stage || undefined,
      preferredMode: preferredMode || undefined,
      jointSafeOnly,
    });

    // Collapse duplicate angles/formats by canonical slug while keeping best demo (prefer mp4)
    const deduped = new Map<string, RankedSwapResult>();
    for (const item of ranked) {
      const slug = item.canonicalSlug || canonicalizeExerciseSlug(item.name);
      const existing = deduped.get(slug);
      if (!existing) {
        deduped.set(slug, { ...item, variantCount: 1 });
      } else {
        existing.variantCount = (existing.variantCount || 1) + 1;
        if (
          item.score === existing.score &&
          item.format === "mp4" &&
          existing.format !== "mp4"
        ) {
          deduped.set(slug, {
            ...item,
            variantCount: existing.variantCount,
          });
        }
      }
    }

    return NextResponse.json({
      swaps: Array.from(deduped.values()).slice(0, 24),
    });
  } catch (err) {
    console.error("GET /api/assets/smart-swap error:", err);
    return NextResponse.json({ error: "Failed to find smart swaps" }, { status: 500 });
  }
}
