import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { ExerciseAsset } from "@/models/ExerciseAsset";

export async function GET(req: NextRequest) {
  try {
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
    const q = (searchParams.get("q") || "").trim();
    const bodyPart = (searchParams.get("bodyPart") || "").trim();
    const format = (searchParams.get("format") || "").trim();
    const equipment = (searchParams.get("equipment") || "").trim();
    const difficulty = (searchParams.get("difficulty") || "").trim();
    const movementPattern = (searchParams.get("movementPattern") || "").trim();
    const environment = (searchParams.get("environment") || "").trim();
    const excludeJointStress = (searchParams.get("excludeJointStress") || "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);

    const page = Math.max(1, Number(searchParams.get("page") || 1));
    const limit = Math.min(60, Math.max(1, Number(searchParams.get("limit") || 24)));

    const filter: Record<string, unknown> = {
      duplicateOf: { $exists: false },
    };

    if (bodyPart && bodyPart !== "All") {
      filter.bodyPart = bodyPart;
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
      filter.$or = [
        { name: { $regex: q, $options: "i" } },
        { aliases: { $regex: q, $options: "i" } },
        { primaryMuscle: { $regex: q, $options: "i" } },
        { equipment: { $regex: q, $options: "i" } },
        { tags: { $regex: q, $options: "i" } },
      ];
    }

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
  } catch (err) {
    console.error("GET /api/assets error:", err);
    return NextResponse.json({ error: "Failed to load assets" }, { status: 500 });
  }
}
