import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { requireAuth } from "@/lib/firebase-admin";
import { handleApiError } from "@/lib/api-utils";
import {
  ProgramTemplate,
  IProgramTemplate,
  IProgramDay,
} from "@/models/ProgramTemplate";
import { SYSTEM_PROGRAMS } from "@/lib/program-catalog";
import { seedAllSystemPrograms } from "@/lib/program-hydration";
import {
  enforceRateLimit,
  getCachedValue,
  getClientIp,
  logActivityEvent,
  readJsonWithLimit,
  setCachedValue,
} from "@/lib/security";
import { validateProgramDays } from "@/lib/validation";

export async function GET(req: NextRequest) {
  try {
    await enforceRateLimit(req, {
      scope: "programs:get",
      limit: 120,
      windowMs: 60_000,
      l1Only: true,
    });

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

    if (!uid) {
      const cached = getCachedValue<IProgramTemplate[]>("programs:system");
      if (cached) {
        return NextResponse.json(
          { programs: cached },
          {
            headers: {
              "Cache-Control": "public, s-maxage=60, stale-while-revalidate=120",
            },
          }
        );
      }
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

    if (!uid) {
      setCachedValue("programs:system", programs, 60_000);
      return NextResponse.json(
        { programs },
        {
          headers: {
            "Cache-Control": "public, s-maxage=60, stale-while-revalidate=120",
          },
        }
      );
    }

    return NextResponse.json({ programs });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const { uid, email } = await requireAuth(req);
    const ip = getClientIp(req);

    await enforceRateLimit(req, {
      scope: "programs:post",
      identifier: uid,
      limit: 30,
      windowMs: 60_000,
      uid,
      email,
    });

    const existingCustomCount = await ProgramTemplate.countDocuments({
      ownerUid: uid,
      isSystem: false,
    });
    if (existingCustomCount >= 100) {
      return NextResponse.json(
        { error: "Maximum 100 custom programs reached. Delete older custom splits first." },
        { status: 400 }
      );
    }

    const body = await readJsonWithLimit<Record<string, unknown>>(req);

    const name = typeof body.name === "string" ? body.name.trim().slice(0, 100) : "";
    if (!name) {
      return NextResponse.json({ error: "Program name is required" }, { status: 400 });
    }

    const slugBase = name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 32);
    const key = `custom-${uid.slice(0, 6)}-${slugBase || "split"}-${Date.now().toString(36)}`;

    let days: unknown = Array.isArray(body.days) ? body.days : [];
    let description =
      typeof body.description === "string" && body.description.trim()
        ? body.description.trim().slice(0, 500)
        : "Custom training split.";
    let weeks = Math.max(1, Math.min(52, Number(body.weeks) || 8));
    let difficulty: "beginner" | "intermediate" | "advanced" =
      body.difficulty === "beginner" || body.difficulty === "advanced"
        ? body.difficulty
        : "intermediate";
    let trackCategory: IProgramTemplate["trackCategory"] =
      typeof body.trackCategory === "string" &&
      [
        "transformation",
        "hypertrophy",
        "strength",
        "calisthenics",
        "conditioning",
        "mobility",
        "custom",
      ].includes(body.trackCategory)
        ? (body.trackCategory as IProgramTemplate["trackCategory"])
        : "custom";

    if (body.forkFromKey && typeof body.forkFromKey === "string") {
      const source = await ProgramTemplate.findOne({
        key: body.forkFromKey.slice(0, 80),
      }).lean();
      if (source) {
        days = source.days;
        description =
          typeof body.description === "string" && body.description.trim()
            ? body.description.trim().slice(0, 500)
            : `Customized from ${source.name}`;
        weeks = body.weeks ? weeks : source.weeks || 8;
        difficulty =
          body.difficulty === "beginner" ||
          body.difficulty === "intermediate" ||
          body.difficulty === "advanced"
            ? body.difficulty
            : source.difficulty || "intermediate";
        trackCategory = "custom";
      }
    }

    const daysValidation = validateProgramDays(days);
    if (!daysValidation.ok) {
      if (daysValidation.suspicious) {
        void logActivityEvent({
          uid,
          email,
          ip,
          category: "security",
          action: "payload_rejected",
          severity: "warn",
          summary: `Rejected oversized custom program: ${daysValidation.error}`,
        });
      }
      return NextResponse.json({ error: daysValidation.error }, { status: 400 });
    }

    const validatedDays = days as IProgramDay[];

    const created = await ProgramTemplate.create({
      key,
      name,
      description,
      trackCategory,
      difficulty,
      weeks,
      daysPerWeek: validatedDays.length,
      isSystem: false,
      ownerUid: uid,
      days: validatedDays,
    });

    void logActivityEvent({
      uid,
      email,
      ip,
      category: "program",
      action: "program_created",
      severity: "info",
      summary: `Created custom program "${name}" (${validatedDays.length} days)`,
    });

    return NextResponse.json({ program: created }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
