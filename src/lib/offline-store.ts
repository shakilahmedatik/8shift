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
  autoAdaptedFrom?: {
    exerciseName: string;
    assetUrl?: string;
    reason: string;
  };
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
  daysPerWeek?: number;
  sessionMinutes?: number;
  equipmentAccess: string[];
  excludedJoints: string[];
  activeProgramKey: string;
}

const DRAFT_PREFIX = "8shift:draft:v3:";
const QUEUE_KEY = "8shift:sync-queue:v2";
const GUEST_DONE_KEY = "8shift:guest-sessions:v2";
const GUEST_UNIT_KEY = "8shift:weight-unit:v1";
const GUEST_PREFS_KEY = "8shift:guest-prefs:v1";

const storeListeners = new Set<() => void>();

export function subscribeOfflineStore(cb: () => void): () => void {
  storeListeners.add(cb);
  const onStorage = () => cb();
  if (typeof window !== "undefined") {
    window.addEventListener("storage", onStorage);
  }
  return () => {
    storeListeners.delete(cb);
    if (typeof window !== "undefined") {
      window.removeEventListener("storage", onStorage);
    }
  };
}

export function notifyOfflineStore(): void {
  for (const cb of storeListeners) cb();
}

export function getPendingSyncCount(): number {
  return getSyncQueue().length;
}

export function getGuestSessionCount(): number {
  return getGuestSessions().length;
}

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
    notifyOfflineStore();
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
    notifyOfflineStore();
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
    notifyOfflineStore();
  } catch {
    // ignore
  }
}

export function removeGuestSession(clientSessionId: string): void {
  const storage = safeStorage();
  if (!storage) return;
  const remaining = getGuestSessions().filter(
    (item) => item.clientSessionId !== clientSessionId
  );
  try {
    storage.setItem(GUEST_DONE_KEY, JSON.stringify(remaining));
    notifyOfflineStore();
  } catch {
    // ignore
  }
}

export function clearGuestSessions(): void {
  const storage = safeStorage();
  if (!storage) return;
  try {
    storage.removeItem(GUEST_DONE_KEY);
    notifyOfflineStore();
  } catch {
    // ignore
  }
}

export function removeSessionFromOfflineStore(params: {
  programKey?: string;
  cycleNumber?: number;
  week: number;
  dayId: string;
}): void {
  const storage = safeStorage();
  if (!storage) return;
  const targetProg = params.programKey || "transform8";
  const targetCycle = params.cycleNumber || 1;

  try {
    const remainingQueue = getSyncQueue().filter(
      (item) =>
        !(
          (item.programKey || "transform8") === targetProg &&
          (item.cycleNumber || 1) === targetCycle &&
          item.week === params.week &&
          item.dayId === params.dayId
        )
    );
    storage.setItem(QUEUE_KEY, JSON.stringify(remainingQueue));

    const remainingGuest = getGuestSessions().filter(
      (item) =>
        !(
          (item.programKey || "transform8") === targetProg &&
          (item.cycleNumber || 1) === targetCycle &&
          item.week === params.week &&
          item.dayId === params.dayId
        )
    );
    storage.setItem(GUEST_DONE_KEY, JSON.stringify(remainingGuest));

    const suffix = `:${targetProg}:c${targetCycle}:w${params.week}:d${params.dayId}`;
    for (let i = storage.length - 1; i >= 0; i--) {
      const k = storage.key(i);
      if (k && k.startsWith(DRAFT_PREFIX) && k.endsWith(suffix)) {
        storage.removeItem(k);
      }
    }
    notifyOfflineStore();
  } catch {
    // ignore
  }
}

export function clearAllWorkoutHistoryLocal(opts?: {
  includeMeasurements?: boolean;
  includeHabits?: boolean;
  includeAll?: boolean;
}): void {
  const storage = safeStorage();
  if (!storage) return;
  try {
    for (let i = storage.length - 1; i >= 0; i--) {
      const k = storage.key(i);
      if (k && k.startsWith(DRAFT_PREFIX)) {
        storage.removeItem(k);
      }
    }
    storage.removeItem(QUEUE_KEY);
    storage.removeItem(GUEST_DONE_KEY);
    storage.removeItem(ON_DEMAND_PROGRAM_KEY);

    if (opts?.includeHabits || opts?.includeAll) {
      storage.removeItem(GUEST_HABITS_KEY);
    }
    if (opts?.includeMeasurements || opts?.includeAll) {
      storage.removeItem(GUEST_MEASUREMENTS_KEY);
    }
    if (opts?.includeAll) {
      storage.removeItem(GUEST_PREFS_KEY);
      storage.removeItem(GUEST_UNIT_KEY);
      lastGuestPrefsRaw = undefined;
      lastGuestPrefsParsed = DEFAULT_GUEST_PREFS;
    }
    notifyOfflineStore();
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
    notifyOfflineStore();
  } catch {
    // ignore
  }
}

export const DEFAULT_GUEST_PREFS: GuestTrainingPrefs = {
  defaultMode: "home",
  trainingGoal: "recomp",
  experienceLevel: "beginner",
  daysPerWeek: 4,
  sessionMinutes: 45,
  equipmentAccess: ["bodyweight", "dumbbell", "bench"],
  excludedJoints: [],
  activeProgramKey: "transform8",
};

let lastGuestPrefsRaw: string | null | undefined;
let lastGuestPrefsParsed: GuestTrainingPrefs = DEFAULT_GUEST_PREFS;

export function loadGuestPrefs(): GuestTrainingPrefs {
  const storage = safeStorage();
  if (!storage) return DEFAULT_GUEST_PREFS;
  try {
    const raw = storage.getItem(GUEST_PREFS_KEY);
    if (raw === lastGuestPrefsRaw) return lastGuestPrefsParsed;
    lastGuestPrefsRaw = raw;
    lastGuestPrefsParsed = raw
      ? { ...DEFAULT_GUEST_PREFS, ...JSON.parse(raw) }
      : DEFAULT_GUEST_PREFS;
    return lastGuestPrefsParsed;
  } catch {
    return DEFAULT_GUEST_PREFS;
  }
}

export function saveGuestPrefs(patch: Partial<GuestTrainingPrefs>): GuestTrainingPrefs {
  const merged = { ...loadGuestPrefs(), ...patch };
  const storage = safeStorage();
  if (storage) {
    try {
      const serialized = JSON.stringify(merged);
      storage.setItem(GUEST_PREFS_KEY, serialized);
      lastGuestPrefsRaw = serialized;
      lastGuestPrefsParsed = merged;
      notifyOfflineStore();
    } catch {
      // ignore
    }
  }
  return merged;
}

export interface GuestHabitEntry {
  date: string; // YYYY-MM-DD
  proteinHits: boolean;
  carbsPortioned: boolean;
  waterLiters: number;
  sleepHours: number;
  steps: number;
  notes?: string;
}

export interface GuestMeasurementEntry {
  _id: string;
  date: string;
  week: number;
  weightKg?: number;
  waistCm?: number;
  chestCm?: number;
  armsCm?: number;
  thighsCm?: number;
  bodyFatPct?: number;
  notes?: string;
}

const GUEST_HABITS_KEY = "8shift:guest-habits:v1";
const GUEST_MEASUREMENTS_KEY = "8shift:guest-measurements:v1";

export function getGuestHabits(): GuestHabitEntry[] {
  const storage = safeStorage();
  if (!storage) return [];
  try {
    const raw = storage.getItem(GUEST_HABITS_KEY);
    return raw ? (JSON.parse(raw) as GuestHabitEntry[]) : [];
  } catch {
    return [];
  }
}

export function saveGuestHabit(entry: GuestHabitEntry): GuestHabitEntry[] {
  const storage = safeStorage();
  const next = getGuestHabits().filter((h) => h.date !== entry.date);
  next.unshift(entry);
  const trimmed = next.sort((a, b) => b.date.localeCompare(a.date)).slice(0, 120);
  if (storage) {
    try {
      storage.setItem(GUEST_HABITS_KEY, JSON.stringify(trimmed));
    } catch {
      // ignore
    }
  }
  return trimmed;
}

export function getGuestMeasurements(): GuestMeasurementEntry[] {
  const storage = safeStorage();
  if (!storage) return [];
  try {
    const raw = storage.getItem(GUEST_MEASUREMENTS_KEY);
    return raw ? (JSON.parse(raw) as GuestMeasurementEntry[]) : [];
  } catch {
    return [];
  }
}

export function saveGuestMeasurements(items: GuestMeasurementEntry[]): void {
  const storage = safeStorage();
  if (!storage) return;
  try {
    storage.setItem(GUEST_MEASUREMENTS_KEY, JSON.stringify(items));
  } catch {
    // ignore
  }
}

export function saveGuestSessionsBulk(sessions: PendingSessionPayload[]): void {
  const storage = safeStorage();
  if (!storage) return;
  const map = new Map<string, PendingSessionPayload>();
  for (const existing of getGuestSessions()) {
    const key = `${existing.programKey || "transform8"}:${existing.cycleNumber}:${existing.week}:${existing.dayId}`;
    map.set(key, existing);
  }
  for (const incoming of sessions) {
    const key = `${incoming.programKey || "transform8"}:${incoming.cycleNumber}:${incoming.week}:${incoming.dayId}`;
    map.set(key, incoming);
  }
  try {
    storage.setItem(GUEST_DONE_KEY, JSON.stringify(Array.from(map.values())));
  } catch {
    // ignore
  }
}

const ON_DEMAND_PROGRAM_KEY = "8shift:ondemand-program:v1";

export function saveOnDemandProgram(program: unknown): void {
  const storage = safeStorage();
  if (!storage) return;
  try {
    storage.setItem(ON_DEMAND_PROGRAM_KEY, JSON.stringify(program));
  } catch {
    // ignore
  }
}

export function loadOnDemandProgram<T = unknown>(): T | null {
  const storage = safeStorage();
  if (!storage) return null;
  try {
    const raw = storage.getItem(ON_DEMAND_PROGRAM_KEY);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

export async function cacheUrlsOffline(urls: string[]): Promise<number> {
  const unique = Array.from(new Set(urls.filter(Boolean)));
  if (unique.length === 0 || typeof window === "undefined") return 0;

  if ("serviceWorker" in navigator) {
    try {
      const reg = await navigator.serviceWorker.ready;
      const worker = reg.active || navigator.serviceWorker.controller;
      if (worker) {
        worker.postMessage({ type: "CACHE_URLS", urls: unique });
        return unique.length;
      }
    } catch {
      // fall through to best-effort fetch
    }
  }
  return 0;
}
