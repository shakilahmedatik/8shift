import mongoose, { Schema, Model } from "mongoose";

export type TrainingGoal =
  | "recomp"
  | "muscle"
  | "strength"
  | "fat_loss"
  | "athletic"
  | "mobility";

export type ExperienceLevel = "beginner" | "intermediate" | "advanced";

export interface IScheduleOverride {
  week: number;
  dayIndex: number; // 0..6
  slotType: string; // e.g. "A", "B", "D1", "Walk", "Mobility", "ActiveRec", "Rest"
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
  trainingGoal: TrainingGoal;
  experienceLevel: ExperienceLevel;
  daysPerWeek?: number;
  sessionMinutes?: number;
  equipmentAccess: string[];
  excludedJoints: string[];
  activeProgramKey: string;
  onboardingCompleted: boolean;
  showOnLeaderboard: boolean;
  isBanned: boolean;
  banReason?: string;
  bannedAt?: Date;
  lastActiveAt?: Date;
  suspiciousFlagCount?: number;
  lastFlaggedAt?: Date;
  cooldownUntil?: Date;
  scheduleOverrides: IScheduleOverride[];
  createdAt?: Date;
  updatedAt?: Date;
}

const ScheduleOverrideSchema = new Schema<IScheduleOverride>(
  {
    week: { type: Number, required: true },
    dayIndex: { type: Number, required: true },
    slotType: { type: String, required: true },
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
    trainingGoal: {
      type: String,
      enum: ["recomp", "muscle", "strength", "fat_loss", "athletic", "mobility"],
      default: "recomp",
    },
    experienceLevel: {
      type: String,
      enum: ["beginner", "intermediate", "advanced"],
      default: "beginner",
    },
    daysPerWeek: { type: Number, default: 4, min: 2, max: 7 },
    sessionMinutes: { type: Number, default: 45, min: 15, max: 120 },
    equipmentAccess: {
      type: [String],
      default: ["bodyweight", "dumbbell", "bench"],
    },
    excludedJoints: { type: [String], default: [] },
    activeProgramKey: { type: String, default: "transform8" },
    onboardingCompleted: { type: Boolean, default: false },
    showOnLeaderboard: { type: Boolean, default: true },
    isBanned: { type: Boolean, default: false },
    banReason: { type: String },
    bannedAt: { type: Date },
    lastActiveAt: { type: Date, default: () => new Date(), index: true },
    suspiciousFlagCount: { type: Number, default: 0 },
    lastFlaggedAt: { type: Date },
    cooldownUntil: { type: Date },
    scheduleOverrides: { type: [ScheduleOverrideSchema], default: [] },
  },
  { timestamps: true }
);

export const UserProfile: Model<IUserProfile> =
  mongoose.models.UserProfile ||
  mongoose.model<IUserProfile>("UserProfile", UserProfileSchema);
