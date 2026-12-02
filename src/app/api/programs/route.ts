import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { requireAuth } from "@/lib/firebase-admin";
import { handleApiError } from "@/lib/api-utils";
import { ProgramTemplate, IProgramTemplate } from "@/models/ProgramTemplate";
import { SYSTEM_PROGRAMS } from "@/lib/program-catalog";
import { seedAllSystemPrograms } from "@/lib/program-hydration";

export async function GET(req: NextRequest) {
  try {
    let uid: string | null = null;
    if (req.headers.get("authorization")) {
      try {
        const authCtx = await requireAuth(req);
        uid = authCtx.uid;
      } catch {
        // public browsing of system programs still works
      }
    }

    if (!process.env.MONGODB_URI) {
      return NextResponse.json({
        programs: SYSTEM_PROGRAMS.map((p) => ({
          ...p,
          isSystem: true,
        })),
      });
    }

    await connectDB();

    const existingSystemCount = await ProgramTemplate.countDocuments({
      key: { $in: SYSTEM_PROGRAMS.map((s) => s.key) },
    });

    if (existingSystemCount < SYSTEM_PROGRAMS.length) {
      await seedAllSystemPrograms();
    }

    const query = uid
      ? { $or: [{ isSystem: { $ne: false } }, { ownerUid: uid }] }
      : { isSystem: { $ne: false } };

    const programs = await ProgramTemplate.find(query)
      .sort({ isSystem: -1, createdAt: 1 })
      .lean<IProgramTemplate[]>();

    return NextResponse.json({ programs });
  } catch (err) {
    console.error("GET /api/programs error:", err);
    return NextResponse.json({ error: "Failed to load programs" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const { uid } = await requireAuth(req);
    const body = await req.json();

    const name = (body.name || "").trim();
    if (!name) {
      return NextResponse.json({ error: "Program name is required" }, { status: 400 });
    }

    const slugBase = name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 32);
    const key = `custom-${uid.slice(0, 6)}-${slugBase || "split"}-${Date.now().toString(36)}`;

    // Optional fork from existing template
    let days = Array.isArray(body.days) ? body.days : [];
    let description = (body.description || "").trim() || "Custom training split.";
    let weeks = Math.max(1, Math.min(52, Number(body.weeks) || 8));
    let difficulty =
      body.difficulty === "beginner" || body.difficulty === "advanced"
        ? body.difficulty
        : "intermediate";
    let trackCategory = body.trackCategory || "custom";

    if (body.forkFromKey && typeof body.forkFromKey === "string") {
      const source = await ProgramTemplate.findOne({ key: body.forkFromKey }).lean();
      if (source) {
        days = source.days;
        description = body.description || `Customized from ${source.name}`;
        weeks = body.weeks ? weeks : source.weeks || 8;
        difficulty = body.difficulty || source.difficulty || "intermediate";
        trackCategory = "custom";
      }
    }

    if (!Array.isArray(days) || days.length === 0) {
      return NextResponse.json(
        { error: "At least one workout day is required" },
        { status: 400 }
      );
    }

    const created = await ProgramTemplate.create({
      key,
      name,
      description,
      trackCategory,
      difficulty,
      weeks,
      daysPerWeek: days.length,
      isSystem: false,
      ownerUid: uid,
      days,
    });

    return NextResponse.json({ program: created }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
