import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { ExerciseAsset, IExerciseAsset } from "@/models/ExerciseAsset";
import {
  canonicalizeExerciseSlug,
  inferClipType,
  inferProgressionLevel,
} from "@/lib/asset-taxonomy";
import { enforceRateLimit } from "@/lib/security";
import { escapeRegex, sanitizeSearchQuery } from "@/lib/validation";
import { handleApiError } from "@/lib/api-utils";

export interface AssetVariantDTO {
  _id: string;
  url: string;
  format: string;
  filename: string;
  resourceType: "image" | "video";
}

function scorePrimaryCandidate(doc: IExerciseAsset): number {
  const fmt = doc.format === "mp4" ? 400 : doc.format === "gif" ? 200 : 100;
  const clip = doc.clipType === "single" || !doc.clipType ? 100 : 0;
  const ai = doc.aiTagged ? 50 : 0;
  const bytes = Math.min(20, Math.floor((doc.bytes || 0) / 100_000));
  return fmt + clip + ai + bytes;
}

function resolveClipType(doc: IExerciseAsset) {
  return doc.clipType || inferClipType(doc.name, doc.movementPattern);
}

function groupAssetsCanonically(docs: IExerciseAsset[]) {
  const groups = new Map<
    string,
    { primary: IExerciseAsset; bestScore: number; variants: AssetVariantDTO[] }
  >();

  for (const doc of docs) {
    const slug = doc.canonicalSlug || canonicalizeExerciseSlug(doc.name);
    const variant: AssetVariantDTO = {
      _id: String(doc._id || doc.publicId || doc.url),
      url: doc.url,
      format: doc.format,
      filename: doc.filename,
      resourceType: doc.resourceType,
    };
    const score = scorePrimaryCandidate(doc);
    const existing = groups.get(slug);
    if (!existing) {
      groups.set(slug, {
        primary: doc,
        bestScore: score,
        variants: [variant],
      });
    } else {
      if (!existing.variants.some((v) => v.url === variant.url)) {
        existing.variants.push(variant);
      }
      if (score > existing.bestScore) {
        existing.primary = doc;
        existing.bestScore = score;
      }
    }
  }

  return Array.from(groups.entries()).map(([slug, g]) => {
    const sortedVariants = [...g.variants].sort((a, b) => {
      if (a.format === "mp4" && b.format !== "mp4") return -1;
      if (b.format === "mp4" && a.format !== "mp4") return 1;
      return a.filename.localeCompare(b.filename);
    });
    return {
      ...g.primary,
      canonicalSlug: slug,
      clipType: resolveClipType(g.primary),
      progressionLevel:
        g.primary.progressionLevel ||
        inferProgressionLevel(
          g.primary.name,
          g.primary.difficulty,
          g.primary.equipment || []
        ),
      variants: sortedVariants,
    };
  });
}

export async function GET(req: NextRequest) {
  try {
    await enforceRateLimit(req, {
      scope: "assets:get",
      limit: 120,
      windowMs: 60_000,
      l1Only: true,
    });

    if (!process.env.MONGODB_URI) {
      return NextResponse.json({
        assets: [],
        total: 0,
        page: 1,
        totalPages: 0,
      });
    }
    await connectDB();
    const { searchParams } = req.nextUrl;
    const q = sanitizeSearchQuery(searchParams.get("q"));
    const bodyPart = (searchParams.get("bodyPart") || "").trim().slice(0, 40);
    const muscle = sanitizeSearchQuery(searchParams.get("muscle"), 40);
    const format = (searchParams.get("format") || "").trim();
    const equipment = (searchParams.get("equipment") || "").trim();
    const difficulty = (searchParams.get("difficulty") || "").trim();
    const movementPattern = (searchParams.get("movementPattern") || "").trim();
    const environment = (searchParams.get("environment") || "").trim();
    const clipType = (searchParams.get("clipType") || "").trim();
    const grouped = searchParams.get("grouped") === "true";
    const includeExcluded = searchParams.get("includeExcluded") === "true";
    const namesParam = (searchParams.get("names") || "").trim();
    const urlsParam = (searchParams.get("urls") || "").trim();
    const excludeJointStress = (searchParams.get("excludeJointStress") || "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);

    const page = Math.max(1, Number(searchParams.get("page") || 1));
    const limit = Math.min(60, Math.max(1, Number(searchParams.get("limit") || 24)));

    // Batch hydration mode for Workout Player: lookup by names or URLs
    if (namesParam || urlsParam) {
      const names = namesParam
        .split("||")
        .map((s) => s.trim())
        .filter(Boolean);
      const urls = urlsParam
        .split("||")
        .map((s) => s.trim())
        .filter(Boolean);
      const slugs = names.map((n) => canonicalizeExerciseSlug(n)).filter(Boolean);

      const orFilters: Record<string, unknown>[] = [];
      if (urls.length > 0) orFilters.push({ url: { $in: urls } });
      if (names.length > 0) orFilters.push({ name: { $in: names } });
      if (slugs.length > 0) orFilters.push({ canonicalSlug: { $in: slugs } });

      if (orFilters.length === 0) {
        return NextResponse.json({ assets: [] });
      }

      const docs = (await ExerciseAsset.find({
        duplicateOf: { $exists: false },
        $or: orFilters,
      }).lean()) as unknown as IExerciseAsset[];

      const groupedDocs = groupAssetsCanonically(docs);
      return NextResponse.json({ assets: groupedDocs });
    }

    const filter: Record<string, unknown> = {
      duplicateOf: { $exists: false },
    };

    if (!includeExcluded) {
      filter.clipType = { $ne: "exclude" };
    }
    if (bodyPart && bodyPart !== "All") {
      filter.bodyPart = bodyPart;
    }
    if (muscle) {
      const lowerMuscle = muscle.toLowerCase();
      if (lowerMuscle === "core") {
        filter.primaryMuscle = { $regex: "abs|core|oblique", $options: "i" };
      } else if (lowerMuscle === "back") {
        filter.primaryMuscle = {
          $regex: "back|lat|trap|rhomboid|erector",
          $options: "i",
        };
      } else if (lowerMuscle === "shoulders") {
        filter.primaryMuscle = { $regex: "shoulder|delt", $options: "i" };
      } else if (lowerMuscle === "chest") {
        filter.primaryMuscle = { $regex: "chest|pec", $options: "i" };
      } else {
        filter.primaryMuscle = { $regex: escapeRegex(muscle), $options: "i" };
      }
    }
    if (format === "gif" || format === "mp4" || format === "jpg" || format === "png") {
      filter.format = format;
    } else if (format === "image") {
      filter.format = { $in: ["gif", "jpg", "png"] };
    }
    if (equipment && equipment !== "all") {
      filter.equipment = equipment;
    }
    if (difficulty && difficulty !== "all") {
      filter.difficulty = difficulty;
    }
    if (movementPattern && movementPattern !== "all") {
      filter.movementPattern = movementPattern;
    }
    if (environment === "home" || environment === "gym") {
      filter.environment = { $in: [environment, "both"] };
    }
    if (excludeJointStress.length > 0) {
      filter.jointStress = { $nin: excludeJointStress };
    }
    if (q) {
      const safeQ = escapeRegex(q);
      filter.$or = [
        { name: { $regex: safeQ, $options: "i" } },
        { aliases: { $regex: safeQ, $options: "i" } },
        { primaryMuscle: { $regex: safeQ, $options: "i" } },
        { equipment: { $regex: safeQ, $options: "i" } },
        { tags: { $regex: safeQ, $options: "i" } },
      ];
    }

    if (!grouped && !clipType) {
      const [assets, total] = await Promise.all([
        ExerciseAsset.find(filter)
          .sort({ needsReview: 1, format: 1, name: 1 })
          .skip((page - 1) * limit)
          .limit(limit)
          .lean(),
        ExerciseAsset.countDocuments(filter),
      ]);

      return NextResponse.json({
        assets,
        total,
        page,
        totalPages: Math.ceil(total / limit),
      });
    }

    // Grouped / clipType-aware query
    const rawDocs = (await ExerciseAsset.find(filter)
      .sort({ needsReview: 1, format: 1, name: 1 })
      .lean()) as unknown as IExerciseAsset[];

    const filteredDocs = rawDocs.filter((doc) => {
      const resolved = resolveClipType(doc);
      if (!includeExcluded && resolved === "exclude") return false;
      if (clipType && clipType !== "all") {
        return resolved === clipType;
      }
      return true;
    });

    const outputList = grouped
      ? groupAssetsCanonically(filteredDocs).sort((a, b) =>
          a.name.localeCompare(b.name)
        )
      : filteredDocs;

    const total = outputList.length;
    const totalPages = Math.max(1, Math.ceil(total / limit));
    const start = (page - 1) * limit;
    const paged = outputList.slice(start, start + limit);

    return NextResponse.json(
      {
        assets: paged,
        total,
        ungroupedTotal: filteredDocs.length,
        page,
        totalPages,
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
