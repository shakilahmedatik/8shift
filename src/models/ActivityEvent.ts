import mongoose, { Schema, Model } from "mongoose";

export type ActivityCategory =
  | "workout"
  | "reset"
  | "account"
  | "program"
  | "admin"
  | "security";

export type ActivitySeverity = "info" | "warn" | "high";

export interface IActivityEvent {
  _id?: string;
  uid?: string;
  email?: string;
  ip?: string;
  category: ActivityCategory;
  action: string;
  severity: ActivitySeverity;
  summary: string;
  metadata?: Record<string, unknown>;
  createdAt: Date;
}

const ActivityEventSchema = new Schema<IActivityEvent>(
  {
    uid: { type: String, index: true },
    email: { type: String, lowercase: true },
    ip: { type: String },
    category: {
      type: String,
      enum: ["workout", "reset", "account", "program", "admin", "security"],
      required: true,
      index: true,
    },
    action: { type: String, required: true, index: true },
    severity: {
      type: String,
      enum: ["info", "warn", "high"],
      default: "info",
      index: true,
    },
    summary: { type: String, required: true, maxlength: 280 },
    metadata: { type: Schema.Types.Mixed },
    createdAt: {
      type: Date,
      default: () => new Date(),
      expires: 30 * 24 * 60 * 60, // 30-day TTL to protect free-tier MongoDB storage
    },
  },
  { versionKey: false }
);

ActivityEventSchema.index({ uid: 1, createdAt: -1 });
ActivityEventSchema.index({ severity: 1, createdAt: -1 });

export const ActivityEvent: Model<IActivityEvent> =
  mongoose.models.ActivityEvent ||
  mongoose.model<IActivityEvent>("ActivityEvent", ActivityEventSchema);
