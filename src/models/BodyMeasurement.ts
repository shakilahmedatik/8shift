import mongoose, { Schema, Model } from "mongoose";

export interface IBodyMeasurement {
  _id?: string;
  uid: string;
  date: string; // YYYY-MM-DD
  week: number;
  weightKg?: number;
  waistCm?: number;
  chestCm?: number;
  armsCm?: number;
  thighsCm?: number;
  bodyFatPct?: number;
  notes?: string;
  createdAt?: Date;
}

const BodyMeasurementSchema = new Schema<IBodyMeasurement>(
  {
    uid: { type: String, required: true, index: true },
    date: { type: String, required: true },
    week: { type: Number, required: true, min: 1, max: 52 },
    weightKg: { type: Number },
    waistCm: { type: Number },
    chestCm: { type: Number },
    armsCm: { type: Number },
    thighsCm: { type: Number },
    bodyFatPct: { type: Number },
    notes: { type: String },
  },
  { timestamps: true }
);

export const BodyMeasurement: Model<IBodyMeasurement> =
  mongoose.models.BodyMeasurement ||
  mongoose.model<IBodyMeasurement>("BodyMeasurement", BodyMeasurementSchema);
