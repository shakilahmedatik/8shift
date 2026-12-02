import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { ExerciseAsset } from "@/models/ExerciseAsset";
import { rankSmartSwaps, SwapCandidate } from "@/lib/smart-swap";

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

    const candidates = (await ExerciseAsset.find(filter)
      .limit(180)
      .lean()) as unknown as SwapCandidate[];

    const ranked = rankSmartSwaps(candidates, {
      bodyPart,
      movementPattern,
      primaryMuscle,
      equipmentAccess,
      excludedJoints,
      experienceLevel: stage || undefined,
      preferredMode: preferredMode || undefined,
      jointSafeOnly,
    });

    return NextResponse.json({
      swaps: ranked.slice(0, 24),
    });
  } catch (err) {
    console.error("GET /api/assets/smart-swap error:", err);
    return NextResponse.json({ error: "Failed to find smart swaps" }, { status: 500 });
  }
}
