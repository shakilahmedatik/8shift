import mongoose, { Schema, Model } from "mongoose";

export type AssetFormat = "gif" | "mp4" | "jpg" | "png" | "other";
export type AssetDifficulty = "beginner" | "intermediate" | "advanced";
export type AssetEnvironment = "home" | "gym" | "both";
export type AssetMetricType = "weight_reps" | "reps" | "seconds" | "distance";
export type AssetClipType = "single" | "circuit" | "mobility_flow" | "exclude";

export interface IExerciseAsset {
  _id?: string;
  name: string;
  canonicalSlug?: string;
  filename: string;
  aliases: string[];
  bodyPart: string;
  primaryMuscle: string;
  secondaryMuscles: string[];
  movementPattern: string;
  equipment: string[];
  difficulty: AssetDifficulty;
  progressionLevel?: number;
  clipType?: AssetClipType;
  isCanonicalPrimary?: boolean;
  environment: AssetEnvironment;
  metricType: AssetMetricType;
  isUnilateral: boolean;
  jointStress: string[];
  formCues: string[];
  resourceType: "image" | "video";
  format: AssetFormat;
  url: string;
  publicId: string;
  bytes: number;
  source: "cloudinary" | "external";
  tags: string[];
  aiTagged: boolean;
  needsReview: boolean;
  duplicateOf?: string;
  createdAt?: Date;
  updatedAt?: Date;
}

const ExerciseAssetSchema = new Schema<IExerciseAsset>(
  {
    name: { type: String, required: true, index: true },
    canonicalSlug: { type: String, default: "", index: true },
    filename: { type: String, required: true },
    aliases: { type: [String], default: [] },
    bodyPart: { type: String, required: true, index: true },
    primaryMuscle: { type: String, default: "", index: true },
    secondaryMuscles: { type: [String], default: [] },
    movementPattern: { type: String, default: "unknown", index: true },
    equipment: { type: [String], default: [], index: true },
    difficulty: {
      type: String,
      enum: ["beginner", "intermediate", "advanced"],
      default: "intermediate",
      index: true,
    },
    progressionLevel: { type: Number, default: 2, min: 1, max: 5 },
    clipType: {
      type: String,
      enum: ["single", "circuit", "mobility_flow", "exclude"],
      default: "single",
      index: true,
    },
    isCanonicalPrimary: { type: Boolean, default: true, index: true },
    environment: {
      type: String,
      enum: ["home", "gym", "both"],
      default: "both",
      index: true,
    },
    metricType: {
      type: String,
      enum: ["weight_reps", "reps", "seconds", "distance"],
      default: "weight_reps",
    },
    isUnilateral: { type: Boolean, default: false },
    jointStress: { type: [String], default: [], index: true },
    formCues: { type: [String], default: [] },
    resourceType: { type: String, enum: ["image", "video"], required: true },
    format: {
      type: String,
      enum: ["gif", "mp4", "jpg", "png", "other"],
      default: "gif",
    },
    url: { type: String, required: true },
    publicId: { type: String, required: true, unique: true },
    bytes: { type: Number, default: 0 },
    source: {
      type: String,
      enum: ["cloudinary", "external"],
      default: "cloudinary",
    },
    tags: { type: [String], default: [] },
    aiTagged: { type: Boolean, default: false },
    needsReview: { type: Boolean, default: false, index: true },
    duplicateOf: { type: String },
  },
  { timestamps: true }
);

ExerciseAssetSchema.index({
  name: "text",
  aliases: "text",
  bodyPart: "text",
  primaryMuscle: "text",
  secondaryMuscles: "text",
  equipment: "text",
  tags: "text",
});

export const ExerciseAsset: Model<IExerciseAsset> =
  mongoose.models.ExerciseAsset ||
  mongoose.model<IExerciseAsset>("ExerciseAsset", ExerciseAssetSchema);
