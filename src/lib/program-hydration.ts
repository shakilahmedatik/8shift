import { connectDB } from "@/lib/mongodb";
import { ExerciseAsset, IExerciseAsset } from "@/models/ExerciseAsset";
import {
  ProgramTemplate,
  IProgramTemplate,
  IProgramDay,
} from "@/models/ProgramTemplate";
import {
  SYSTEM_PROGRAMS,
  SystemProgramSpec,
} from "@/lib/program-catalog";

async function findBestAsset(
  suggestedFilename: string | undefined,
  exerciseName: string,
  bodyPart: string,
  assetCache?: Map<string, IExerciseAsset>
): Promise<IExerciseAsset | null> {
  if (suggestedFilename && assetCache?.has(suggestedFilename)) {
    return assetCache.get(suggestedFilename) || null;
  }

  if (suggestedFilename) {
    const exact = await ExerciseAsset.findOne({ filename: suggestedFilename }).lean<IExerciseAsset>();
    if (exact) {
      assetCache?.set(suggestedFilename, exact);
      return exact;
    }
  }

  const words = exerciseName
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length > 2);

  if (words.length > 0) {
    const regex = new RegExp(words.join(".*"), "i");
    const byName = await ExerciseAsset.findOne({
      $or: [{ name: regex }, { aliases: regex }],
      duplicateOf: { $exists: false },
      needsReview: { $ne: true },
    })
      .sort({ format: 1 })
      .lean<IExerciseAsset>();
    if (byName) return byName;
  }

  return ExerciseAsset.findOne({
    bodyPart,
    duplicateOf: { $exists: false },
    needsReview: { $ne: true },
  })
    .sort({ format: 1 })
    .lean<IExerciseAsset>();
}

export async function hydrateSystemProgram(
  spec: SystemProgramSpec,
  assetCache?: Map<string, IExerciseAsset>
): Promise<IProgramTemplate> {
  const days: IProgramDay[] = [];

  for (const day of spec.days) {
    const exercises = [];
    for (const ex of day.exercises) {
      const homeAsset = await findBestAsset(
        ex.homeSuggestedFilename,
        ex.homeName,
        ex.bodyPart,
        assetCache
      );
      const gymAsset = await findBestAsset(
        ex.gymSuggestedFilename,
        ex.gymName,
        ex.bodyPart,
        assetCache
      );

      exercises.push({
        exerciseId: ex.exerciseId,
        order: ex.order,
        bodyPart: ex.bodyPart,
        isFinisher: Boolean(ex.isFinisher),
        supersetGroup: ex.supersetGroup,
        targetSets: ex.targetSets,
        targetReps: ex.targetReps,
        restSeconds: ex.restSeconds,
        targetRpe: ex.targetRpe,
        movementPattern:
          ex.movementPattern ||
          homeAsset?.movementPattern ||
          gymAsset?.movementPattern,
        jointStress:
          ex.jointStress?.length
            ? ex.jointStress
            : homeAsset?.jointStress || gymAsset?.jointStress || [],
        homeName: ex.homeName,
        homeAssetId: homeAsset?._id?.toString(),
        homeAssetUrl: homeAsset?.url,
        homeMetricType: ex.homeMetricType || homeAsset?.metricType || "weight_reps",
        gymName: ex.gymName,
        gymAssetId: gymAsset?._id?.toString(),
        gymAssetUrl: gymAsset?.url,
        gymMetricType: ex.gymMetricType || gymAsset?.metricType || "weight_reps",
      });
    }

    days.push({
      dayId: day.dayId,
      code: day.code,
      title: day.title,
      muscleFocus: day.muscleFocus,
      exercises,
    });
  }

  return {
    key: spec.key,
    name: spec.name,
    description: spec.description,
    trackCategory: spec.trackCategory,
    difficulty: spec.difficulty,
    weeks: spec.weeks,
    daysPerWeek: spec.daysPerWeek,
    isSystem: true,
    days,
  };
}

export async function seedAllSystemPrograms(): Promise<IProgramTemplate[]> {
  await connectDB();
  const cache = new Map<string, IExerciseAsset>();
  const seeded: IProgramTemplate[] = [];

  for (const spec of SYSTEM_PROGRAMS) {
    const hydrated = await hydrateSystemProgram(spec, cache);
    const saved = await ProgramTemplate.findOneAndUpdate(
      { key: spec.key },
      { $set: hydrated },
      { upsert: true, returnDocument: "after" }
    ).lean<IProgramTemplate>();
    if (saved) seeded.push(saved);
  }

  return seeded;
}
