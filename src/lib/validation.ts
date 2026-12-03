export const MAX_JSON_BODY_BYTES = 102_400; // 100 KB

export function escapeRegex(input: string): string {
  return input.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function sanitizeSearchQuery(raw: string | null | undefined, maxLen = 64): string {
  if (!raw) return "";
  return raw.trim().slice(0, maxLen);
}

export function isSafeHttpUrl(raw: string): boolean {
  if (!raw || raw.length > 500) return false;
  try {
    const parsed = new URL(raw);
    if (parsed.protocol === "https:") return true;
    if (process.env.NODE_ENV !== "production" && parsed.protocol === "http:") {
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

export interface ValidatedSet {
  setNumber: number;
  setType: "warmup" | "working" | "dropset" | "amrap";
  metricType: "weight_reps" | "reps" | "seconds" | "distance";
  weightKg: number;
  reps: number;
  durationSec?: number;
  distanceM?: number;
  rpe?: number;
  rir?: number;
  completed: boolean;
}

export interface ValidatedExerciseLog {
  exerciseId: string;
  exerciseName: string;
  mode: "home" | "gym";
  metricType: "weight_reps" | "reps" | "seconds" | "distance";
  swappedAssetUrl?: string;
  sets: ValidatedSet[];
  notes?: string;
}

export interface ValidatedSessionInput {
  week: number;
  cycleNumber: number;
  programKey: string;
  dayId: string;
  clientSessionId?: string;
  mode: "home" | "gym";
  sessionDate: string;
  startedAt?: Date;
  completedAt: Date;
  warmupCompleted: boolean;
  cooldownCompleted: boolean;
  exercises: ValidatedExerciseLog[];
  sessionRpe?: number;
  durationMinutes?: number;
  notes: string;
  completed: boolean;
}

export function validateSessionPayload(
  raw: unknown
):
  | { ok: true; data: ValidatedSessionInput }
  | { ok: false; error: string; suspicious?: boolean } {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return { ok: false, error: "Invalid session payload" };
  }
  const body = raw as Record<string, unknown>;

  const week = Number(body.week);
  const cycleNumber = Number(body.cycleNumber ?? 1);
  const programKey =
    typeof body.programKey === "string" && body.programKey.trim()
      ? body.programKey.trim().slice(0, 80)
      : "transform8";
  const dayId = typeof body.dayId === "string" ? body.dayId.trim().slice(0, 40) : "";

  if (!Number.isFinite(week) || week < 1 || week > 52 || !dayId) {
    return { ok: false, error: "Invalid week or dayId" };
  }
  if (!Number.isFinite(cycleNumber) || cycleNumber < 1 || cycleNumber > 100) {
    return { ok: false, error: "Invalid cycleNumber", suspicious: true };
  }

  const rawExercises = Array.isArray(body.exercises) ? body.exercises : [];
  if (rawExercises.length > 40) {
    return {
      ok: false,
      error: "Too many exercises in a single session (max 40)",
      suspicious: true,
    };
  }

  const exercises: ValidatedExerciseLog[] = [];
  for (const exRaw of rawExercises) {
    if (!exRaw || typeof exRaw !== "object") continue;
    const ex = exRaw as Record<string, unknown>;
    const exerciseId = String(ex.exerciseId || "").trim().slice(0, 80);
    const exerciseName = String(ex.exerciseName || "").trim().slice(0, 120);
    if (!exerciseId || !exerciseName) continue;

    const rawSets = Array.isArray(ex.sets) ? ex.sets : [];
    if (rawSets.length > 30) {
      return {
        ok: false,
        error: "Too many sets for an exercise (max 30)",
        suspicious: true,
      };
    }

    const sets: ValidatedSet[] = [];
    for (let idx = 0; idx < rawSets.length; idx++) {
      const stRaw = rawSets[idx];
      if (!stRaw || typeof stRaw !== "object") continue;
      const st = stRaw as Record<string, unknown>;

      const weightKg = Number(st.weightKg ?? 0);
      const reps = Number(st.reps ?? 0);
      const durationSec =
        st.durationSec !== undefined && st.durationSec !== null
          ? Number(st.durationSec)
          : undefined;
      const distanceM =
        st.distanceM !== undefined && st.distanceM !== null
          ? Number(st.distanceM)
          : undefined;
      const rpe =
        st.rpe !== undefined && st.rpe !== null ? Number(st.rpe) : undefined;
      const rir =
        st.rir !== undefined && st.rir !== null ? Number(st.rir) : undefined;

      if (
        !Number.isFinite(weightKg) ||
        weightKg < 0 ||
        weightKg > 1000 ||
        !Number.isFinite(reps) ||
        reps < 0 ||
        reps > 1000
      ) {
        return {
          ok: false,
          error: "Set weight or reps out of valid range",
          suspicious: true,
        };
      }
      if (
        durationSec !== undefined &&
        (!Number.isFinite(durationSec) || durationSec < 0 || durationSec > 86400)
      ) {
        return { ok: false, error: "Set duration out of valid range", suspicious: true };
      }
      if (
        distanceM !== undefined &&
        (!Number.isFinite(distanceM) || distanceM < 0 || distanceM > 200_000)
      ) {
        return { ok: false, error: "Set distance out of valid range", suspicious: true };
      }

      const setType =
        st.setType === "warmup" ||
        st.setType === "dropset" ||
        st.setType === "amrap"
          ? st.setType
          : "working";
      const metricType =
        st.metricType === "reps" ||
        st.metricType === "seconds" ||
        st.metricType === "distance"
          ? st.metricType
          : "weight_reps";

      sets.push({
        setNumber:
          Number.isFinite(Number(st.setNumber)) && Number(st.setNumber) >= 1
            ? Math.min(30, Math.floor(Number(st.setNumber)))
            : idx + 1,
        setType,
        metricType,
        weightKg: Math.round(weightKg * 100) / 100,
        reps: Math.floor(reps),
        durationSec: durationSec !== undefined ? Math.round(durationSec) : undefined,
        distanceM: distanceM !== undefined ? Math.round(distanceM) : undefined,
        rpe:
          rpe !== undefined && Number.isFinite(rpe) && rpe >= 1 && rpe <= 10
            ? rpe
            : undefined,
        rir:
          rir !== undefined && Number.isFinite(rir) && rir >= 0 && rir <= 10
            ? rir
            : undefined,
        completed: Boolean(st.completed),
      });
    }

    const exMetric =
      ex.metricType === "reps" ||
      ex.metricType === "seconds" ||
      ex.metricType === "distance"
        ? ex.metricType
        : "weight_reps";

    const swappedAssetUrl =
      typeof ex.swappedAssetUrl === "string" && isSafeHttpUrl(ex.swappedAssetUrl.trim())
        ? ex.swappedAssetUrl.trim()
        : undefined;

    exercises.push({
      exerciseId,
      exerciseName,
      mode: ex.mode === "gym" ? "gym" : "home",
      metricType: exMetric,
      swappedAssetUrl,
      sets,
      notes: typeof ex.notes === "string" ? ex.notes.slice(0, 300) : undefined,
    });
  }

  const sessionDate =
    typeof body.sessionDate === "string" && /^\d{4}-\d{2}-\d{2}$/.test(body.sessionDate)
      ? body.sessionDate
      : new Date().toISOString().slice(0, 10);

  const sessionRpeRaw =
    body.sessionRpe !== undefined && body.sessionRpe !== null && body.sessionRpe !== ""
      ? Number(body.sessionRpe)
      : undefined;
  const sessionRpe =
    sessionRpeRaw !== undefined &&
    Number.isFinite(sessionRpeRaw) &&
    sessionRpeRaw >= 1 &&
    sessionRpeRaw <= 10
      ? sessionRpeRaw
      : undefined;

  const durationRaw =
    body.durationMinutes !== undefined &&
    body.durationMinutes !== null &&
    body.durationMinutes !== ""
      ? Number(body.durationMinutes)
      : undefined;
  const durationMinutes =
    durationRaw !== undefined &&
    Number.isFinite(durationRaw) &&
    durationRaw >= 0 &&
    durationRaw <= 600
      ? Math.round(durationRaw)
      : undefined;

  return {
    ok: true,
    data: {
      week: Math.floor(week),
      cycleNumber: Math.floor(cycleNumber),
      programKey,
      dayId,
      clientSessionId:
        typeof body.clientSessionId === "string"
          ? body.clientSessionId.slice(0, 100)
          : undefined,
      mode: body.mode === "gym" ? "gym" : "home",
      sessionDate,
      startedAt:
        typeof body.startedAt === "string" || typeof body.startedAt === "number"
          ? new Date(body.startedAt)
          : undefined,
      completedAt:
        typeof body.completedAt === "string" || typeof body.completedAt === "number"
          ? new Date(body.completedAt)
          : new Date(),
      warmupCompleted: Boolean(body.warmupCompleted),
      cooldownCompleted: Boolean(body.cooldownCompleted),
      exercises,
      sessionRpe,
      durationMinutes,
      notes: typeof body.notes === "string" ? body.notes.slice(0, 1000) : "",
      completed: Boolean(body.completed),
    },
  };
}

export function validateMeasurementPayload(
  raw: unknown
):
  | {
      ok: true;
      data: {
        date: string;
        week: number;
        weightKg?: number;
        waistCm?: number;
        chestCm?: number;
        armsCm?: number;
        thighsCm?: number;
        bodyFatPct?: number;
        notes: string;
      };
    }
  | { ok: false; error: string; suspicious?: boolean } {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return { ok: false, error: "Invalid measurement payload" };
  }
  const body = raw as Record<string, unknown>;
  const parseOpt = (v: unknown, min: number, max: number): number | undefined | null => {
    if (v === undefined || v === null || v === "") return undefined;
    const n = Number(v);
    if (!Number.isFinite(n) || n < min || n > max) return null;
    return Math.round(n * 100) / 100;
  };

  const weightKg = parseOpt(body.weightKg, 15, 500);
  const waistCm = parseOpt(body.waistCm, 20, 350);
  const chestCm = parseOpt(body.chestCm, 20, 350);
  const armsCm = parseOpt(body.armsCm, 10, 150);
  const thighsCm = parseOpt(body.thighsCm, 15, 250);
  const bodyFatPct = parseOpt(body.bodyFatPct, 2, 75);

  if (
    weightKg === null ||
    waistCm === null ||
    chestCm === null ||
    armsCm === null ||
    thighsCm === null ||
    bodyFatPct === null
  ) {
    return { ok: false, error: "Measurement value out of realistic bounds", suspicious: true };
  }

  const date =
    typeof body.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(body.date)
      ? body.date
      : new Date().toISOString().slice(0, 10);

  return {
    ok: true,
    data: {
      date,
      week: Math.max(1, Math.min(52, Math.floor(Number(body.week) || 1))),
      weightKg,
      waistCm,
      chestCm,
      armsCm,
      thighsCm,
      bodyFatPct,
      notes: typeof body.notes === "string" ? body.notes.slice(0, 300) : "",
    },
  };
}

export function validateProgramDays(
  days: unknown
): { ok: true } | { ok: false; error: string; suspicious?: boolean } {
  if (!Array.isArray(days) || days.length === 0) {
    return { ok: false, error: "At least one workout day is required" };
  }
  if (days.length > 14) {
    return { ok: false, error: "Maximum 14 days per program", suspicious: true };
  }
  for (const day of days) {
    if (!day || typeof day !== "object") {
      return { ok: false, error: "Invalid day entry" };
    }
    const d = day as Record<string, unknown>;
    if (!Array.isArray(d.exercises) || d.exercises.length > 25) {
      return {
        ok: false,
        error: "Each day must have an exercises array (max 25)",
        suspicious: Array.isArray(d.exercises) && d.exercises.length > 25,
      };
    }
  }
  return { ok: true };
}
