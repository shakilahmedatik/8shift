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
    const page = Math.max(1, Number(searchParams.get("page") || 1));
    const limit = Math.min(60, Math.max(1, Number(searchParams.get("limit") || 24)));

    const filter: Record<string, unknown> = {};
    if (bodyPart && bodyPart !== "All") {
      filter.bodyPart = bodyPart;
    }
    if (format === "gif" || format === "mp4") {
      filter.format = format;
    }
    if (q) {
      filter.name = { $regex: q, $options: "i" };
    }

    const [assets, total] = await Promise.all([
      ExerciseAsset.find(filter)
        .sort({ format: 1, name: 1 })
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
