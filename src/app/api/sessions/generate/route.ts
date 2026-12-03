import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { ExerciseAsset, IExerciseAsset } from "@/models/ExerciseAsset";
import { canonicalizeExerciseSlug, inferClipType } from "@/lib/asset-taxonomy";
import { matchesUserEquipment } from "@/lib/smart-swap";
import type { MetricType } from "@/models/WorkoutSessionLog";
import {
  enforceRateLimit,
  getCachedValue,
  readJsonWithLimit,
  setCachedValue,
} from "@/lib/security";
import { handleApiError } from "@/lib/api-utils";

export type GeneratorFocus =
  | "full_body"
  | "upper_push"
  | "upper_pull"
  | "legs_glutes"
  | "arms"
  | "core_conditioning"
  | "mobility";

interface SlotRule {
  label: string;
  bodyParts: string[];
  patterns?: string[];
  muscles?: string[];
  isFinisher?: boolean;
}

const FOCUS_SLOTS: Record<GeneratorFocus, { title: string; muscleFocus: string; slots: SlotRule[] }> = {
  full_body: {
    title: "Express Full-Body Strength",
    muscleFocus: "Legs / Chest / Back / Shoulders / Core",
    slots: [
      { label: "Lower Squat", bodyParts: ["Legs"], patterns: ["squat"] },
      { label: "Upper Push", bodyParts: ["Chest", "Shoulders"], patterns: ["push"] },
      { label: "Upper Pull", bodyParts: ["Back"], patterns: ["pull"] },
      { label: "Lower Hinge", bodyParts: ["Legs", "Back"], patterns: ["hinge"] },
      { label: "Shoulders / Arms", bodyParts: ["Shoulders", "Arms"], patterns: ["isolation", "push"] },
      { label: "Core Finisher", bodyParts: ["Abs"], patterns: ["core", "cardio"], isFinisher: true },
    ],
  },
  upper_push: {
    title: "Upper Body Push Express",
    muscleFocus: "Chest / Front & Side Delts / Triceps",
    slots: [
      { label: "Horizontal Press", bodyParts: ["Chest"], patterns: ["push"] },
      { label: "Vertical Press", bodyParts: ["Shoulders"], patterns: ["push"] },
      { label: "Chest Isolation", bodyParts: ["Chest"], patterns: ["isolation"] },
      { label: "Lateral Delts", bodyParts: ["Shoulders"], patterns: ["isolation"] },
      { label: "Triceps", bodyParts: ["Arms"], muscles: ["Triceps"], patterns: ["isolation", "push"] },
      { label: "Core Finisher", bodyParts: ["Abs"], patterns: ["core"], isFinisher: true },
    ],
  },
  upper_pull: {
    title: "Upper Body Pull & Posture",
    muscleFocus: "Lats / Upper Back / Rear Delts / Biceps",
    slots: [
      { label: "Vertical Pull", bodyParts: ["Back"], patterns: ["pull"] },
      { label: "Horizontal Row", bodyParts: ["Back"], patterns: ["pull"] },
      { label: "Rear Delts", bodyParts: ["Shoulders", "Back"], muscles: ["Rear Delts", "Upper Back"] },
      { label: "Biceps", bodyParts: ["Arms"], muscles: ["Biceps"], patterns: ["isolation"] },
      { label: "Forearms / Traps", bodyParts: ["Arms", "Back"], muscles: ["Forearms", "Traps"] },
      { label: "Core Stability", bodyParts: ["Abs"], patterns: ["core"], isFinisher: true },
    ],
  },
  legs_glutes: {
    title: "Lower Body Power & Glutes",
    muscleFocus: "Quads / Hamstrings / Glutes / Calves",
    slots: [
      { label: "Primary Squat", bodyParts: ["Legs"], patterns: ["squat"] },
      { label: "Primary Hinge", bodyParts: ["Legs"], patterns: ["hinge"] },
      { label: "Unilateral Lunge", bodyParts: ["Legs"], patterns: ["lunge"] },
      { label: "Hamstrings / Glutes", bodyParts: ["Legs"], muscles: ["Hamstrings", "Glutes"], patterns: ["isolation", "hinge"] },
      { label: "Calves", bodyParts: ["Legs"], muscles: ["Calves"] },
      { label: "Core Carry / Plank", bodyParts: ["Abs"], patterns: ["core"], isFinisher: true },
    ],
  },
  arms: {
    title: "Arms & Shoulders Pump",
    muscleFocus: "Biceps / Triceps / Side & Rear Delts",
    slots: [
      { label: "Biceps Compound/Bar", bodyParts: ["Arms"], muscles: ["Biceps"] },
      { label: "Triceps Heavy", bodyParts: ["Arms"], muscles: ["Triceps"] },
      { label: "Side Delts", bodyParts: ["Shoulders"], muscles: ["Side Delts", "Shoulders"] },
      { label: "Biceps Stretch/Hammer", bodyParts: ["Arms"], muscles: ["Biceps", "Forearms"] },
      { label: "Triceps Overhead", bodyParts: ["Arms"], muscles: ["Triceps"] },
      { label: "Forearms", bodyParts: ["Arms"], muscles: ["Forearms"], isFinisher: true },
    ],
  },
  core_conditioning: {
    title: "Conditioning & Core Engine",
    muscleFocus: "Full Body / Core / Conditioning",
    slots: [
      { label: "Full-Body Conditioning", bodyParts: ["Legs", "Abs", "Chest"], patterns: ["cardio", "squat"] },
      { label: "Core Anti-Extension", bodyParts: ["Abs"], patterns: ["core"] },
      { label: "Push / Climber", bodyParts: ["Chest", "Abs"], patterns: ["push", "cardio"] },
      { label: "Rotational Core", bodyParts: ["Abs"], muscles: ["Obliques"], patterns: ["core"] },
      { label: "Posterior Chain", bodyParts: ["Back", "Legs"], patterns: ["hinge"] },
      { label: "Finisher", bodyParts: ["Abs"], patterns: ["core", "cardio"], isFinisher: true },
    ],
  },
  mobility: {
    title: "Mobility & Joint Recovery Flow",
    muscleFocus: "Spine / Shoulders / Hips / Ankles",
    slots: [
      { label: "Thoracic Mobility", bodyParts: ["Back", "Shoulders"], patterns: ["mobility"] },
      { label: "Hip Activation", bodyParts: ["Legs"], patterns: ["hinge", "mobility"] },
      { label: "Spine Extension", bodyParts: ["Back"], patterns: ["mobility", "hinge"] },
      { label: "Shoulder Rotation", bodyParts: ["Shoulders", "Back"], patterns: ["mobility", "isolation"] },
      { label: "Core Brace", bodyParts: ["Abs"], patterns: ["core"], isFinisher: true },
    ],
  },
};

function targetCountFromDuration(minutes: number): number {
  if (minutes <= 20) return 3;
  if (minutes <= 30) return 4;
  if (minutes <= 45) return 5;
  return 6;
}

export async function POST(req: NextRequest) {
  try {
    await enforceRateLimit(req, {
      scope: "sessions:generate",
      limit: 60,
      windowMs: 60_000,
    });

    if (!process.env.MONGODB_URI) {
      return NextResponse.json(
        { error: "Database connection not configured" },
        { status: 500 }
      );
    }

    const body = await readJsonWithLimit<Record<string, unknown>>(req).catch(
      (err) => {
        if (err instanceof Error && err.message === "PAYLOAD_TOO_LARGE") throw err;
        return {} as Record<string, unknown>;
      }
    );
    const focus: GeneratorFocus =
      typeof body.focus === "string" && body.focus in FOCUS_SLOTS
        ? (body.focus as GeneratorFocus)
        : "full_body";
    const durationMinutes = Math.max(15, Math.min(75, Number(body.durationMinutes) || 35));
    const mode: "home" | "gym" = body.mode === "gym" ? "gym" : "home";
    const stage: "beginner" | "intermediate" | "advanced" =
      body.experienceLevel === "beginner" || body.experienceLevel === "advanced"
        ? body.experienceLevel
        : "intermediate";
    const eqList: string[] = Array.isArray(body.equipmentAccess)
      ? body.equipmentAccess.slice(0, 30).map((s: unknown) => String(s).toLowerCase())
      : ["bodyweight", "dumbbell"];
    const excluded = new Set<string>(
      Array.isArray(body.excludedJoints)
        ? body.excludedJoints.slice(0, 20).map((s: unknown) => String(s).toLowerCase())
        : []
    );

    const spec = FOCUS_SLOTS[focus];
    const desiredCount = targetCountFromDuration(durationMinutes);
    const activeSlots = spec.slots.slice(0, desiredCount);

    let allDocs = getCachedValue<IExerciseAsset[]>("assets:generator-pool");
    if (!allDocs) {
      await connectDB();
      allDocs = (await ExerciseAsset.find({
        duplicateOf: { $exists: false },
        needsReview: { $ne: true },
        clipType: { $ne: "exclude" },
      }).lean()) as unknown as IExerciseAsset[];
      setCachedValue("assets:generator-pool", allDocs, 5 * 60_000);
    }

    const cleanPool = allDocs.filter((d) => {
      const ct = d.clipType || inferClipType(d.name, d.movementPattern);
      if (ct === "exclude") return false;
      if (focus !== "mobility" && ct === "mobility_flow") return false;
      if (ct === "circuit" && focus !== "core_conditioning") return false;
      const stress = (d.jointStress || []).map((j) => j.toLowerCase());
      if (stress.some((j) => excluded.has(j))) return false;
      return true;
    });

    const usedSlugs = new Set<string>();
    const pickedExercises = [];

    const setsForStage = durationMinutes <= 20 ? 3 : stage === "beginner" ? 3 : 4;
    const restSeconds =
      focus === "mobility" ? 35 : focus === "core_conditioning" ? 45 : stage === "beginner" ? 75 : 65;

    for (let i = 0; i < activeSlots.length; i++) {
      const slot = activeSlots[i];
      const candidates = cleanPool
        .map((doc) => {
          const slug = doc.canonicalSlug || canonicalizeExerciseSlug(doc.name);
          if (usedSlugs.has(slug)) return { doc, slug, score: -9999 };

          let score = 0;
          if (slot.bodyParts.includes(doc.bodyPart)) score += 35;
          if (slot.patterns?.includes(doc.movementPattern)) score += 30;
          if (
            slot.muscles?.some(
              (m) => m.toLowerCase() === (doc.primaryMuscle || "").toLowerCase()
            )
          ) {
            score += 40;
          }

          const eqOk = matchesUserEquipment(doc.equipment, eqList);
          score += eqOk ? 35 : -60;

          if (doc.environment === mode || doc.environment === "both") score += 12;
          if (doc.difficulty === stage) score += 12;
          else if (stage === "beginner" && doc.difficulty === "advanced") score -= 30;
          if (doc.format === "mp4") score += 6;
          if (doc.aiTagged) score += 5;
          // Small deterministic-ish tie jitter so regenerating offers fresh options
          score += Math.random() * 6;

          return { doc, slug, score };
        })
        .filter((x) => x.score > 0)
        .sort((a, b) => b.score - a.score);

      const chosen = candidates[0];
      if (!chosen) continue;

      usedSlugs.add(chosen.slug);
      const doc = chosen.doc;
      const metric: MetricType =
        (doc.metricType as MetricType) ||
        (focus === "mobility" ? "seconds" : "weight_reps");

      pickedExercises.push({
        exerciseId: `OD_${focus.toUpperCase()}_${i + 1}`,
        order: i + 1,
        bodyPart: doc.bodyPart,
        isFinisher: Boolean(slot.isFinisher),
        targetSets: setsForStage,
        targetReps:
          metric === "seconds"
            ? "40 sec"
            : focus === "mobility"
            ? "12–15"
            : stage === "advanced"
            ? "8–12"
            : "10–12",
        restSeconds,
        targetRpe: focus === "mobility" ? "6" : stage === "beginner" ? "7" : "8",
        movementPattern: doc.movementPattern,
        jointStress: doc.jointStress || [],
        homeName: doc.name,
        homeAssetId: String(doc._id || ""),
        homeAssetUrl: doc.url,
        homeMetricType: metric,
        gymName: doc.name,
        gymAssetId: String(doc._id || ""),
        gymAssetUrl: doc.url,
        gymMetricType: metric,
      });
    }

    if (pickedExercises.length === 0) {
      return NextResponse.json(
        { error: "No matching exercises found for current filters." },
        { status: 404 }
      );
    }

    const program = {
      key: "ondemand",
      name: `${spec.title} (${durationMinutes}m)`,
      description: `On-demand ${durationMinutes}-minute session generated for ${stage} stage (${mode} mode).`,
      trackCategory: focus === "mobility" ? "mobility" : "custom",
      difficulty: stage,
      weeks: 1,
      daysPerWeek: 1,
      isSystem: false,
      days: [
        {
          dayId: "ON_DEMAND",
          code: "EXPRESS",
          title: spec.title,
          muscleFocus: spec.muscleFocus,
          exercises: pickedExercises,
        },
      ],
    };

    return NextResponse.json({ program });
  } catch (err) {
    return handleApiError(err);
  }
}
