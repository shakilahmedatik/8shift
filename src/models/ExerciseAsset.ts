import mongoose, { Schema, Model } from "mongoose";

export interface IExerciseAsset {
  _id?: string;
  name: string;
  filename: string;
  bodyPart: string;
  resourceType: "image" | "video";
  format: "gif" | "mp4" | "other";
  url: string;
  publicId: string;
  bytes: number;
  source: "cloudinary" | "external";
  tags: string[];
  createdAt?: Date;
  updatedAt?: Date;
}

const ExerciseAssetSchema = new Schema<IExerciseAsset>(
  {
    name: { type: String, required: true, index: true },
    filename: { type: String, required: true },
    bodyPart: { type: String, required: true, index: true },
    resourceType: { type: String, enum: ["image", "video"], required: true },
    format: { type: String, enum: ["gif", "mp4", "other"], default: "gif" },
    url: { type: String, required: true },
    publicId: { type: String, required: true, unique: true },
    bytes: { type: Number, default: 0 },
    source: {
      type: String,
      enum: ["cloudinary", "external"],
      default: "cloudinary",
    },
    tags: { type: [String], default: [] },
  },
  { timestamps: true }
);

ExerciseAssetSchema.index({ name: "text", bodyPart: "text", tags: "text" });

export const ExerciseAsset: Model<IExerciseAsset> =
  mongoose.models.ExerciseAsset ||
  mongoose.model<IExerciseAsset>("ExerciseAsset", ExerciseAssetSchema);
