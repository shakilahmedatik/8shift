import mongoose, { Schema, Model } from "mongoose";

export interface ISetLog {
  setNumber: number;
  weightKg: number;
  reps: number;
  rpe?: number;
  completed: boolean;
}

export interface IExerciseSessionLog {
  exerciseId: string;
  exerciseName: string;
  mode: "home" | "gym";
  swappedAssetUrl?: string;
  sets: ISetLog[];
  notes?: string;
}

export interface IWorkoutSessionLog {
  _id?: string;
  uid: string;
  week: number;
  phase: number;
  dayId: "A" | "B" | "C" | "D";
  mode: "home" | "gym";
  sessionDate: string; // YYYY-MM-DD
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
    weightKg: { type: Number, default: 0 },
    reps: { type: Number, default: 0 },
    rpe: { type: Number },
    completed: { type: Boolean, default: false },
  },
  { _id: false }
);

const ExerciseSessionLogSchema = new Schema<IExerciseSessionLog>(
  {
    exerciseId: { type: String, required: true },
    exerciseName: { type: String, required: true },
    mode: { type: String, enum: ["home", "gym"], default: "home" },
    swappedAssetUrl: { type: String },
    sets: { type: [SetLogSchema], default: [] },
    notes: { type: String },
  },
  { _id: false }
);

const WorkoutSessionLogSchema = new Schema<IWorkoutSessionLog>(
  {
    uid: { type: String, required: true, index: true },
    week: { type: Number, required: true, min: 1, max: 8 },
    phase: { type: Number, required: true, min: 1, max: 4 },
    dayId: { type: String, enum: ["A", "B", "C", "D"], required: true },
    mode: { type: String, enum: ["home", "gym"], default: "home" },
    sessionDate: { type: String, required: true },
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

WorkoutSessionLogSchema.index({ uid: 1, week: 1, dayId: 1 });

export const WorkoutSessionLog: Model<IWorkoutSessionLog> =
  mongoose.models.WorkoutSessionLog ||
  mongoose.model<IWorkoutSessionLog>("WorkoutSessionLog", WorkoutSessionLogSchema);
