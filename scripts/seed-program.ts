import path from "node:path";
import dotenv from "dotenv";
import { connectDB } from "../src/lib/mongodb";
import { ExerciseAsset } from "../src/models/ExerciseAsset";
import { ProgramTemplate, IProgramDay } from "../src/models/ProgramTemplate";
import { WORKOUT_DAYS } from "../src/lib/program-data";

dotenv.config({ path: path.resolve(process.cwd(), ".env.local") });
dotenv.config({ path: path.resolve(process.cwd(), ".env") });

async function findBestAsset(
  suggestedFilename: string | undefined,
  exerciseName: string,
  bodyPart: string
) {
  if (suggestedFilename) {
    const exact = await ExerciseAsset.findOne({ filename: suggestedFilename }).lean();
    if (exact) return exact;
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
      needsReview: { $ne: true },
    })
      .sort({ format: 1 })
      .lean();
    if (byName) return byName;
  }

  return ExerciseAsset.findOne({
    bodyPart,
    needsReview: { $ne: true },
  })
    .sort({ format: 1 })
    .lean();
}

export async function seedProgramTemplate() {
  await connectDB();

  const days: IProgramDay[] = [];
  for (const day of WORKOUT_DAYS) {
    const exercises = [];
    for (const ex of day.exercises) {
      const homeAsset = await findBestAsset(
        ex.home.suggestedAssetFilename,
        ex.home.name,
        ex.bodyPart
      );
      const gymAsset = await findBestAsset(
        ex.gym.suggestedAssetFilename,
        ex.gym.name,
        ex.bodyPart
      );

      exercises.push({
        exerciseId: ex.id,
        order: ex.order,
        bodyPart: ex.bodyPart,
        isFinisher: Boolean(ex.isFinisher),
        homeName: ex.home.name,
        homeAssetId: homeAsset?._id?.toString(),
        homeAssetUrl: homeAsset?.url,
        homeMetricType: ex.home.metricType || "weight_reps",
        gymName: ex.gym.name,
        gymAssetId: gymAsset?._id?.toString(),
        gymAssetUrl: gymAsset?.url,
        gymMetricType: ex.gym.metricType || "weight_reps",
      });
    }

    days.push({
      dayId: day.id,
      code: day.code,
      title: day.title,
      muscleFocus: day.muscleFocus,
      exercises,
    });
  }

  const template = await ProgramTemplate.findOneAndUpdate(
    { key: "transform8" },
    {
      $set: {
        key: "transform8",
        name: "TRANSFORM8 8-Week Blueprint",
        days,
      },
    },
    { upsert: true, new: true }
  );

  return template;
}

if (require.main === module) {
  seedProgramTemplate()
    .then((tpl) => {
      console.log(`Seeded ProgramTemplate "${tpl.name}" with ${tpl.days.length} days.`);
      process.exit(0);
    })
    .catch((err) => {
      console.error(err);
      process.exit(1);
    });
}
