import mongoose, { Schema, Model } from "mongoose";

export interface IBenchmarkRetest {
  _id?: string;
  uid: string;
  stage: "week1" | "week8";
  pushups60s?: number;
  squats60s?: number;
  plankMaxSec?: number;
  row8rmKg?: number;
  recordedDate: string;
  notes?: string;
  updatedAt?: Date;
}

const BenchmarkRetestSchema = new Schema<IBenchmarkRetest>(
  {
    uid: { type: String, required: true, index: true },
    stage: { type: String, enum: ["week1", "week8"], required: true },
    pushups60s: { type: Number },
    squats60s: { type: Number },
    plankMaxSec: { type: Number },
    row8rmKg: { type: Number },
    recordedDate: {
      type: String,
      default: () => new Date().toISOString().slice(0, 10),
    },
    notes: { type: String },
  },
  { timestamps: true }
);

BenchmarkRetestSchema.index({ uid: 1, stage: 1 }, { unique: true });

export const BenchmarkRetest: Model<IBenchmarkRetest> =
  mongoose.models.BenchmarkRetest ||
  mongoose.model<IBenchmarkRetest>("BenchmarkRetest", BenchmarkRetestSchema);
