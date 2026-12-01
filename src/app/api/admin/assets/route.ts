import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/firebase-admin";
import { handleApiError } from "@/lib/api-utils";
import { ExerciseAsset } from "@/models/ExerciseAsset";

export async function POST(req: NextRequest) {
  try {
    const { isAdmin } = await requireAuth(req);
    if (!isAdmin) throw new Error("FORBIDDEN");

    const body = await req.json();
    const url = (body.url || "").trim();
    const name = (body.name || "").trim();
    const bodyPart = (body.bodyPart || "Uncertain").trim();
    const format = body.format === "mp4" || url.toLowerCase().endsWith(".mp4") ? "mp4" : "gif";
    const resourceType = format === "mp4" ? "video" : "image";

    if (!url || !name) {
      return NextResponse.json({ error: "Name and URL are required" }, { status: 400 });
    }

    const publicId =
      body.publicId?.trim() ||
      `external/${bodyPart.toLowerCase()}/${name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${Date.now()}`;

    const asset = await ExerciseAsset.create({
      name,
      filename: body.filename || `${name}.${format}`,
      bodyPart,
      resourceType,
      format,
      url,
      publicId,
      bytes: Number(body.bytes) || 0,
      source: body.source === "cloudinary" ? "cloudinary" : "external",
      tags: Array.isArray(body.tags)
        ? body.tags
        : [bodyPart.toLowerCase(), format, "custom"],
    });

    return NextResponse.json({ asset }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
