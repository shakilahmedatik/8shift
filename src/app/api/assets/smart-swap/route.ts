import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { ExerciseAsset } from "@/models/ExerciseAsset";
import { rankSmartSwaps, RankedSwapResult, SwapCandidate } from "@/lib/smart-swap";
import { canonicalizeExerciseSlug, inferClipType } from "@/lib/asset-taxonomy";
import { enforceRateLimit } from "@/lib/security";
import { escapeRegex, sanitizeSearchQuery } from "@/lib/validation";
import { handleApiError } from "@/lib/api-utils";

export async function GET(req: NextRequest) {
  try {
    await enforceRateLimit(req, {
      scope: "assets:smart-swap",
      limit: 120,
      windowMs: 60_000,
      l1Only: true,
    });
    if (!process.env.MONGODB_URI) {
      return NextResponse.json({ swaps: [] });
    }
    await connectDB();

    const sp = req.nextUrl.searchParams;
    const bodyPart = (sp.get("bodyPart") || "").trim().slice(0, 40);
    const movementPattern = (sp.get("movementPattern") || "").trim().slice(0, 40);
    const primaryMuscle = (sp.get("primaryMuscle") || "").trim().slice(0, 40);
    const q = sanitizeSearchQuery(sp.get("q"));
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
      const safeQ = escapeRegex(q);
      filter.$or = [
        { name: { $regex: safeQ, $options: "i" } },
        { aliases: { $regex: safeQ, $options: "i" } },
        { primaryMuscle: { $regex: safeQ, $options: "i" } },
        { equipment: { $regex: safeQ, $options: "i" } },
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

    return NextResponse.json(
      {
        swaps: Array.from(deduped.values()).slice(0, 24),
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
