import mongoose, { Schema, Model } from "mongoose";

export interface IDailyHabitLog {
  _id?: string;
  uid: string;
  date: string; // YYYY-MM-DD
  proteinHits: boolean;
  carbsPortioned: boolean;
  waterLiters: number;
  sleepHours: number;
  steps: number;
  notes?: string;
  createdAt?: Date;
  updatedAt?: Date;
}

const DailyHabitLogSchema = new Schema<IDailyHabitLog>(
  {
    uid: { type: String, required: true, index: true },
    date: { type: String, required: true },
    proteinHits: { type: Boolean, default: false },
    carbsPortioned: { type: Boolean, default: false },
    waterLiters: { type: Number, default: 0, min: 0, max: 15 },
    sleepHours: { type: Number, default: 0, min: 0, max: 24 },
    steps: { type: Number, default: 0, min: 0, max: 100000 },
    notes: { type: String },
  },
  { timestamps: true }
);

DailyHabitLogSchema.index({ uid: 1, date: 1 }, { unique: true });

export const DailyHabitLog: Model<IDailyHabitLog> =
  mongoose.models.DailyHabitLog ||
  mongoose.model<IDailyHabitLog>("DailyHabitLog", DailyHabitLogSchema);
