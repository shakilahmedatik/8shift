import { NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { ProgramTemplate } from "@/models/ProgramTemplate";
import { WORKOUT_DAYS, PHASES, WARMUP_ITEMS, COOLDOWN_ITEMS } from "@/lib/program-data";

export async function GET() {
  try {
    let days = null;
    if (process.env.MONGODB_URI) {
      await connectDB();
      const tpl = await ProgramTemplate.findOne({ key: "transform8" }).lean();
      if (tpl && tpl.days?.length) {
        days = tpl.days.map((d) => {
          const raw = d as unknown as Record<string, unknown>;
          return {
            dayId: d.dayId,
            code: d.code,
            title: (d.title || raw.titleEn || `Day ${d.dayId}`) as string,
            muscleFocus: (d.muscleFocus || raw.muscleFocusEn || "") as string,
            exercises: d.exercises || [],
          };
        });
      }
    }

    if (!days) {
      days = WORKOUT_DAYS.map((d) => ({
        dayId: d.id,
        code: d.code,
        title: d.title,
        muscleFocus: d.muscleFocus,
        exercises: d.exercises.map((ex) => ({
          exerciseId: ex.id,
          order: ex.order,
          bodyPart: ex.bodyPart,
          isFinisher: Boolean(ex.isFinisher),
          homeName: ex.home.name,
          gymName: ex.gym.name,
        })),
      }));
    }

    return NextResponse.json({
      days,
      phases: PHASES,
      warmup: WARMUP_ITEMS,
      cooldown: COOLDOWN_ITEMS,
    });
  } catch (err) {
    console.error("GET /api/program error:", err);
    return NextResponse.json({ error: "Failed to load program" }, { status: 500 });
  }
}
