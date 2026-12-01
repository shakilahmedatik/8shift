import mongoose, { Schema, Model } from "mongoose";

export interface IScheduleOverride {
  week: number;
  dayIndex: number; // 0..6
  slotType: "A" | "B" | "C" | "D" | "Walk" | "Mobility" | "ActiveRec" | "Rest";
  completed?: boolean;
}

export interface IUserProfile {
  uid: string;
  email: string;
  displayName: string;
  photoURL?: string;
  role: "user" | "admin";
  startDate: string; // YYYY-MM-DD
  defaultMode: "home" | "gym";
  weightUnit: "kg" | "lbs";
  currentCycle: number;
  showOnLeaderboard: boolean;
  isBanned: boolean;
  scheduleOverrides: IScheduleOverride[];
  createdAt?: Date;
  updatedAt?: Date;
}

const ScheduleOverrideSchema = new Schema<IScheduleOverride>(
  {
    week: { type: Number, required: true },
    dayIndex: { type: Number, required: true },
    slotType: {
      type: String,
      enum: ["A", "B", "C", "D", "Walk", "Mobility", "ActiveRec", "Rest"],
      required: true,
    },
    completed: { type: Boolean, default: false },
  },
  { _id: false }
);

const UserProfileSchema = new Schema<IUserProfile>(
  {
    uid: { type: String, required: true, unique: true, index: true },
    email: { type: String, required: true, lowercase: true, index: true },
    displayName: { type: String, default: "Athlete" },
    photoURL: { type: String },
    role: { type: String, enum: ["user", "admin"], default: "user" },
    startDate: {
      type: String,
      default: () => new Date().toISOString().slice(0, 10),
    },
    defaultMode: { type: String, enum: ["home", "gym"], default: "home" },
    weightUnit: { type: String, enum: ["kg", "lbs"], default: "kg" },
    currentCycle: { type: Number, default: 1, min: 1 },
    showOnLeaderboard: { type: Boolean, default: true },
    isBanned: { type: Boolean, default: false },
    scheduleOverrides: { type: [ScheduleOverrideSchema], default: [] },
  },
  { timestamps: true }
);

export const UserProfile: Model<IUserProfile> =
  mongoose.models.UserProfile ||
  mongoose.model<IUserProfile>("UserProfile", UserProfileSchema);
