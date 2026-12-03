import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { ProgramTemplate, IProgramTemplate } from "@/models/ProgramTemplate";
import { PHASES, WARMUP_ITEMS, COOLDOWN_ITEMS } from "@/lib/program-data";
import { SYSTEM_PROGRAMS } from "@/lib/program-catalog";
import { hydrateSystemProgram } from "@/lib/program-hydration";
import { enforceRateLimit } from "@/lib/security";
import { handleApiError } from "@/lib/api-utils";

export async function GET(req: NextRequest) {
  try {
    await enforceRateLimit(req, {
      scope: "program:get",
      limit: 120,
      windowMs: 60_000,
      l1Only: true,
    });
    const key = (req.nextUrl.searchParams.get("key") || "transform8").trim().slice(0, 80);
    let program: IProgramTemplate | null = null;

    if (process.env.MONGODB_URI) {
      await connectDB();
      const tpl = await ProgramTemplate.findOne({ key }).lean();
      if (tpl && tpl.days?.length) {
        program = {
          key: tpl.key,
          name: tpl.name,
          description:
            tpl.description ||
            SYSTEM_PROGRAMS.find((p) => p.key === tpl.key)?.description ||
            "Structured multi-week training program.",
          trackCategory: tpl.trackCategory || "transformation",
          difficulty: tpl.difficulty || "intermediate",
          weeks: tpl.weeks || 8,
          daysPerWeek: tpl.daysPerWeek || tpl.days.length || 4,
          isSystem: tpl.isSystem !== false,
          ownerUid: tpl.ownerUid,
          days: tpl.days.map((d) => {
            const raw = d as unknown as Record<string, unknown>;
            return {
              dayId: d.dayId,
              code: d.code,
              title: (d.title || raw.titleEn || `Day ${d.dayId}`) as string,
              muscleFocus: (d.muscleFocus || raw.muscleFocusEn || "") as string,
              exercises: d.exercises || [],
            };
          }),
        };
      } else {
        const spec = SYSTEM_PROGRAMS.find((p) => p.key === key);
        if (spec) {
          program = await hydrateSystemProgram(spec);
          await ProgramTemplate.findOneAndUpdate(
            { key: spec.key },
            { $set: program },
            { upsert: true }
          );
        }
      }
    }

    if (!program) {
      const spec =
        SYSTEM_PROGRAMS.find((p) => p.key === key) || SYSTEM_PROGRAMS[0];
      program = {
        key: spec.key,
        name: spec.name,
        description: spec.description,
        trackCategory: spec.trackCategory,
        difficulty: spec.difficulty,
        weeks: spec.weeks,
        daysPerWeek: spec.daysPerWeek,
        isSystem: true,
        days: spec.days.map((d) => ({
          dayId: d.dayId,
          code: d.code,
          title: d.title,
          muscleFocus: d.muscleFocus,
          exercises: d.exercises.map((ex) => ({
            exerciseId: ex.exerciseId,
            order: ex.order,
            bodyPart: ex.bodyPart,
            isFinisher: Boolean(ex.isFinisher),
            supersetGroup: ex.supersetGroup,
            targetSets: ex.targetSets,
            targetReps: ex.targetReps,
            restSeconds: ex.restSeconds,
            targetRpe: ex.targetRpe,
            movementPattern: ex.movementPattern,
            jointStress: ex.jointStress || [],
            homeName: ex.homeName,
            homeMetricType: ex.homeMetricType || "weight_reps",
            gymName: ex.gymName,
            gymMetricType: ex.gymMetricType || "weight_reps",
          })),
        })),
      };
    }

    return NextResponse.json(
      {
        program,
        days: program.days,
        phases: PHASES,
        warmup: WARMUP_ITEMS,
        cooldown: COOLDOWN_ITEMS,
      },
      {
        headers: program.isSystem
          ? { "Cache-Control": "public, s-maxage=60, stale-while-revalidate=120" }
          : undefined,
      }
    );
  } catch (err) {
    return handleApiError(err);
  }
}
