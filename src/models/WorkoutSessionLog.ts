import mongoose, { Schema, Model } from "mongoose";

export type SetType = "warmup" | "working" | "dropset" | "amrap";
export type MetricType = "weight_reps" | "reps" | "seconds" | "distance";

export interface ISetLog {
  setNumber: number;
  setType?: SetType;
  metricType?: MetricType;
  weightKg: number;
  reps: number;
  durationSec?: number;
  distanceM?: number;
  rpe?: number;
  rir?: number;
  completed: boolean;
}

export interface IExerciseSessionLog {
  exerciseId: string;
  exerciseName: string;
  mode: "home" | "gym";
  metricType?: MetricType;
  swappedAssetUrl?: string;
  sets: ISetLog[];
  notes?: string;
}

export interface IWorkoutSessionLog {
  _id?: string;
  uid: string;
  programKey: string;
  cycleNumber: number;
  clientSessionId?: string;
  week: number;
  phase: number;
  dayId: string;
  mode: "home" | "gym";
  sessionDate: string; // YYYY-MM-DD
  startedAt?: Date;
  completedAt?: Date;
  warmupCompleted: boolean;
  cooldownCompleted: boolean;
  exercises: IExerciseSessionLog[];
  sessionRpe?: number;
  durationMinutes?: number;
  notes?: string;
  completed: boolean;
  createdAt?: Date;
  updatedAt?: Date;
}

const SetLogSchema = new Schema<ISetLog>(
  {
    setNumber: { type: Number, required: true },
    setType: {
      type: String,
      enum: ["warmup", "working", "dropset", "amrap"],
      default: "working",
    },
    metricType: {
      type: String,
      enum: ["weight_reps", "reps", "seconds", "distance"],
      default: "weight_reps",
    },
    weightKg: { type: Number, default: 0 },
    reps: { type: Number, default: 0 },
    durationSec: { type: Number },
    distanceM: { type: Number },
    rpe: { type: Number },
    rir: { type: Number },
    completed: { type: Boolean, default: false },
  },
  { _id: false }
);

const ExerciseSessionLogSchema = new Schema<IExerciseSessionLog>(
  {
    exerciseId: { type: String, required: true },
    exerciseName: { type: String, required: true },
    mode: { type: String, enum: ["home", "gym"], default: "home" },
    metricType: {
      type: String,
      enum: ["weight_reps", "reps", "seconds", "distance"],
      default: "weight_reps",
    },
    swappedAssetUrl: { type: String },
    sets: { type: [SetLogSchema], default: [] },
    notes: { type: String },
  },
  { _id: false }
);

const WorkoutSessionLogSchema = new Schema<IWorkoutSessionLog>(
  {
    uid: { type: String, required: true, index: true },
    programKey: { type: String, default: "transform8", index: true },
    cycleNumber: { type: Number, default: 1, min: 1 },
    clientSessionId: { type: String },
    week: { type: Number, required: true, min: 1, max: 52 },
    phase: { type: Number, required: true, min: 1, max: 4 },
    dayId: { type: String, required: true },
    mode: { type: String, enum: ["home", "gym"], default: "home" },
    sessionDate: { type: String, required: true },
    startedAt: { type: Date },
    completedAt: { type: Date },
    warmupCompleted: { type: Boolean, default: false },
    cooldownCompleted: { type: Boolean, default: false },
    exercises: { type: [ExerciseSessionLogSchema], default: [] },
    sessionRpe: { type: Number },
    durationMinutes: { type: Number },
    notes: { type: String },
    completed: { type: Boolean, default: false },
  },
  { timestamps: true }
);

WorkoutSessionLogSchema.index({ uid: 1, programKey: 1, cycleNumber: 1, week: 1, dayId: 1 });

export const WorkoutSessionLog: Model<IWorkoutSessionLog> =
  mongoose.models.WorkoutSessionLog ||
  mongoose.model<IWorkoutSessionLog>("WorkoutSessionLog", WorkoutSessionLogSchema);
