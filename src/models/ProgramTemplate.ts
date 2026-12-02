import mongoose, { Schema, Model } from "mongoose";
import type { MetricType } from "./WorkoutSessionLog";

export interface IProgramExerciseMapping {
  exerciseId: string;
  order: number;
  bodyPart: string;
  isFinisher: boolean;
  supersetGroup?: string;
  targetSets?: number;
  targetReps?: string;
  restSeconds?: number;
  targetRpe?: string;
  movementPattern?: string;
  jointStress?: string[];
  homeName: string;
  homeAssetId?: string;
  homeAssetUrl?: string;
  homeMetricType?: MetricType;
  gymName: string;
  gymAssetId?: string;
  gymAssetUrl?: string;
  gymMetricType?: MetricType;
}

export interface IProgramDay {
  dayId: string;
  code: string;
  title: string;
  muscleFocus: string;
  exercises: IProgramExerciseMapping[];
}

export interface IProgramTemplate {
  key: string;
  name: string;
  description: string;
  trackCategory:
    | "transformation"
    | "hypertrophy"
    | "strength"
    | "calisthenics"
    | "conditioning"
    | "mobility"
    | "custom";
  difficulty: "beginner" | "intermediate" | "advanced";
  weeks: number;
  daysPerWeek: number;
  isSystem: boolean;
  ownerUid?: string;
  days: IProgramDay[];
  updatedAt?: Date;
}

const ProgramExerciseMappingSchema = new Schema<IProgramExerciseMapping>(
  {
    exerciseId: { type: String, required: true },
    order: { type: Number, required: true },
    bodyPart: { type: String, required: true },
    isFinisher: { type: Boolean, default: false },
    supersetGroup: { type: String },
    targetSets: { type: Number },
    targetReps: { type: String },
    restSeconds: { type: Number },
    targetRpe: { type: String },
    movementPattern: { type: String },
    jointStress: { type: [String], default: [] },
    homeName: { type: String, required: true },
    homeAssetId: { type: String },
    homeAssetUrl: { type: String },
    homeMetricType: {
      type: String,
      enum: ["weight_reps", "reps", "seconds", "distance"],
    },
    gymName: { type: String, required: true },
    gymAssetId: { type: String },
    gymAssetUrl: { type: String },
    gymMetricType: {
      type: String,
      enum: ["weight_reps", "reps", "seconds", "distance"],
    },
  },
  { _id: false }
);

const ProgramDaySchema = new Schema<IProgramDay>(
  {
    dayId: { type: String, required: true },
    code: { type: String, required: true },
    title: { type: String, required: true },
    muscleFocus: { type: String, required: true },
    exercises: { type: [ProgramExerciseMappingSchema], default: [] },
  },
  { _id: false }
);

const ProgramTemplateSchema = new Schema<IProgramTemplate>(
  {
    key: { type: String, required: true, unique: true, default: "transform8" },
    name: { type: String, required: true, default: "TRANSFORM8 8-Week Blueprint" },
    description: {
      type: String,
      default: "Periodized 4-phase strength and body transformation blueprint.",
    },
    trackCategory: {
      type: String,
      enum: [
        "transformation",
        "hypertrophy",
        "strength",
        "calisthenics",
        "conditioning",
        "mobility",
        "custom",
      ],
      default: "transformation",
    },
    difficulty: {
      type: String,
      enum: ["beginner", "intermediate", "advanced"],
      default: "intermediate",
    },
    weeks: { type: Number, default: 8, min: 1, max: 52 },
    daysPerWeek: { type: Number, default: 4, min: 1, max: 7 },
    isSystem: { type: Boolean, default: true, index: true },
    ownerUid: { type: String, index: true },
    days: { type: [ProgramDaySchema], default: [] },
  },
  { timestamps: true }
);

export const ProgramTemplate: Model<IProgramTemplate> =
  mongoose.models.ProgramTemplate ||
  mongoose.model<IProgramTemplate>("ProgramTemplate", ProgramTemplateSchema);
