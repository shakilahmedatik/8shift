import mongoose, { Schema, Model } from "mongoose";

export interface IProgramExerciseMapping {
  exerciseId: string;
  order: number;
  bodyPart: string;
  isFinisher: boolean;
  homeName: string;
  homeAssetId?: string;
  homeAssetUrl?: string;
  gymName: string;
  gymAssetId?: string;
  gymAssetUrl?: string;
}

export interface IProgramDay {
  dayId: "A" | "B" | "C" | "D";
  code: string;
  titleEn: string;
  titleBn: string;
  muscleFocusEn: string;
  muscleFocusBn: string;
  exercises: IProgramExerciseMapping[];
}

export interface IProgramTemplate {
  key: string;
  name: string;
  days: IProgramDay[];
  updatedAt?: Date;
}

const ProgramExerciseMappingSchema = new Schema<IProgramExerciseMapping>(
  {
    exerciseId: { type: String, required: true },
    order: { type: Number, required: true },
    bodyPart: { type: String, required: true },
    isFinisher: { type: Boolean, default: false },
    homeName: { type: String, required: true },
    homeAssetId: { type: String },
    homeAssetUrl: { type: String },
    gymName: { type: String, required: true },
    gymAssetId: { type: String },
    gymAssetUrl: { type: String },
  },
  { _id: false }
);

const ProgramDaySchema = new Schema<IProgramDay>(
  {
    dayId: { type: String, enum: ["A", "B", "C", "D"], required: true },
    code: { type: String, required: true },
    titleEn: { type: String, required: true },
    titleBn: { type: String, required: true },
    muscleFocusEn: { type: String, required: true },
    muscleFocusBn: { type: String, required: true },
    exercises: { type: [ProgramExerciseMappingSchema], default: [] },
  },
  { _id: false }
);

const ProgramTemplateSchema = new Schema<IProgramTemplate>(
  {
    key: { type: String, required: true, unique: true, default: "transform8" },
    name: { type: String, required: true, default: "TRANSFORM8 8-Week Blueprint" },
    days: { type: [ProgramDaySchema], default: [] },
  },
  { timestamps: true }
);

export const ProgramTemplate: Model<IProgramTemplate> =
  mongoose.models.ProgramTemplate ||
  mongoose.model<IProgramTemplate>("ProgramTemplate", ProgramTemplateSchema);
