export type SetType = "warmup" | "working" | "dropset" | "amrap";
export type MetricType = "weight_reps" | "reps" | "seconds" | "distance";

export interface OfflineSetEntry {
  setNumber: number;
  setType: SetType;
  metricType: MetricType;
  weightKg: number;
  reps: number;
  durationSec?: number;
  distanceM?: number;
  rpe?: number;
  completed: boolean;
}

export interface OfflineExerciseEntry {
  exerciseId: string;
  exerciseName: string;
  mode: "home" | "gym";
  metricType: MetricType;
  assetUrl?: string;
  sets: OfflineSetEntry[];
  notes?: string;
}

export interface WorkoutDraft {
  key: string;
  programKey: string;
  cycleNumber: number;
  week: number;
  dayId: string;
  mode: "home" | "gym";
  startedAt: number;
  updatedAt: number;
  warmupDone: Record<string, boolean>;
  cooldownDone: Record<string, boolean>;
  exercises: OfflineExerciseEntry[];
  sessionRpe: number;
  notes: string;
}

export interface PendingSessionPayload {
  clientSessionId: string;
  programKey: string;
  cycleNumber: number;
  week: number;
  dayId: string;
  mode: "home" | "gym";
  sessionDate: string;
  startedAt: string;
  completedAt: string;
  warmupCompleted: boolean;
  cooldownCompleted: boolean;
  exercises: {
    exerciseId: string;
    exerciseName: string;
    mode: "home" | "gym";
    metricType: MetricType;
    swappedAssetUrl?: string;
    sets: OfflineSetEntry[];
    notes?: string;
  }[];
  sessionRpe?: number;
  durationMinutes?: number;
  notes?: string;
  completed: boolean;
}

export interface GuestTrainingPrefs {
  defaultMode: "home" | "gym";
  trainingGoal: string;
  experienceLevel: "beginner" | "intermediate" | "advanced";
  equipmentAccess: string[];
  excludedJoints: string[];
  activeProgramKey: string;
}

const DRAFT_PREFIX = "8shift:draft:v3:";
const QUEUE_KEY = "8shift:sync-queue:v2";
const GUEST_DONE_KEY = "8shift:guest-sessions:v2";
const GUEST_UNIT_KEY = "8shift:weight-unit:v1";
const GUEST_PREFS_KEY = "8shift:guest-prefs:v1";

function safeStorage(): Storage | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export function makeDraftKey(
  scope: string,
  programKey: string,
  cycleNumber: number,
  week: number,
  dayId: string
): string {
  return `${DRAFT_PREFIX}${scope}:${programKey}:c${cycleNumber}:w${week}:d${dayId}`;
}

export function loadDraft(key: string): WorkoutDraft | null {
  const storage = safeStorage();
  if (!storage) return null;
  try {
    const raw = storage.getItem(key);
    return raw ? (JSON.parse(raw) as WorkoutDraft) : null;
  } catch {
    return null;
  }
}

export function saveDraft(draft: WorkoutDraft): void {
  const storage = safeStorage();
  if (!storage) return;
  try {
    storage.setItem(draft.key, JSON.stringify(draft));
  } catch {
    // ignore quota issues
  }
}

export function clearDraft(key: string): void {
  const storage = safeStorage();
  if (!storage) return;
  try {
    storage.removeItem(key);
  } catch {
    // ignore
  }
}

export function getSyncQueue(): PendingSessionPayload[] {
  const storage = safeStorage();
  if (!storage) return [];
  try {
    const raw = storage.getItem(QUEUE_KEY);
    return raw ? (JSON.parse(raw) as PendingSessionPayload[]) : [];
  } catch {
    return [];
  }
}

export function enqueueSessionSync(payload: PendingSessionPayload): void {
  const storage = safeStorage();
  if (!storage) return;
  const existing = getSyncQueue().filter(
    (item) =>
      !(
        (item.programKey || "transform8") === payload.programKey &&
        item.cycleNumber === payload.cycleNumber &&
        item.week === payload.week &&
        item.dayId === payload.dayId
      )
  );
  existing.push(payload);
  try {
    storage.setItem(QUEUE_KEY, JSON.stringify(existing));
  } catch {
    // ignore
  }
}

export function removeQueuedSession(clientSessionId: string): void {
  const storage = safeStorage();
  if (!storage) return;
  const remaining = getSyncQueue().filter(
    (item) => item.clientSessionId !== clientSessionId
  );
  try {
    storage.setItem(QUEUE_KEY, JSON.stringify(remaining));
  } catch {
    // ignore
  }
}

export function getGuestSessions(): PendingSessionPayload[] {
  const storage = safeStorage();
  if (!storage) return [];
  try {
    const raw = storage.getItem(GUEST_DONE_KEY);
    return raw ? (JSON.parse(raw) as PendingSessionPayload[]) : [];
  } catch {
    return [];
  }
}

export function saveGuestSession(payload: PendingSessionPayload): void {
  const storage = safeStorage();
  if (!storage) return;
  const existing = getGuestSessions().filter(
    (item) =>
      !(
        (item.programKey || "transform8") === payload.programKey &&
        item.cycleNumber === payload.cycleNumber &&
        item.week === payload.week &&
        item.dayId === payload.dayId
      )
  );
  existing.push(payload);
  try {
    storage.setItem(GUEST_DONE_KEY, JSON.stringify(existing));
  } catch {
    // ignore
  }
}

export function clearGuestSessions(): void {
  const storage = safeStorage();
  if (!storage) return;
  try {
    storage.removeItem(GUEST_DONE_KEY);
  } catch {
    // ignore
  }
}

export function loadLocalWeightUnit(): "kg" | "lbs" {
  const storage = safeStorage();
  if (!storage) return "kg";
  return storage.getItem(GUEST_UNIT_KEY) === "lbs" ? "lbs" : "kg";
}

export function saveLocalWeightUnit(unit: "kg" | "lbs"): void {
  const storage = safeStorage();
  if (!storage) return;
  try {
    storage.setItem(GUEST_UNIT_KEY, unit);
  } catch {
    // ignore
  }
}

export function loadGuestPrefs(): GuestTrainingPrefs {
  const defaults: GuestTrainingPrefs = {
    defaultMode: "home",
    trainingGoal: "recomp",
    experienceLevel: "beginner",
    equipmentAccess: ["bodyweight", "dumbbell", "bench"],
    excludedJoints: [],
    activeProgramKey: "transform8",
  };
  const storage = safeStorage();
  if (!storage) return defaults;
  try {
    const raw = storage.getItem(GUEST_PREFS_KEY);
    if (!raw) return defaults;
    return { ...defaults, ...JSON.parse(raw) };
  } catch {
    return defaults;
  }
}

export function saveGuestPrefs(patch: Partial<GuestTrainingPrefs>): GuestTrainingPrefs {
  const merged = { ...loadGuestPrefs(), ...patch };
  const storage = safeStorage();
  if (storage) {
    try {
      storage.setItem(GUEST_PREFS_KEY, JSON.stringify(merged));
    } catch {
      // ignore
    }
  }
  return merged;
}
