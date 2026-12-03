"use client";

import React, {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
  useSyncExternalStore,
} from "react";
import { onAuthStateChanged, User } from "firebase/auth";
import {
  auth,
  isFirebaseConfigured,
  signInWithGoogle,
  signOut,
} from "@/lib/firebase-client";
import {
  PHASES,
  WARMUP_ITEMS,
  COOLDOWN_ITEMS,
  PhaseConfig,
  WarmupCoolDownItem,
} from "@/lib/program-data";
import {
  clearGuestSessions,
  DEFAULT_GUEST_PREFS,
  getGuestSessionCount,
  getGuestSessions,
  getPendingSyncCount,
  getSyncQueue,
  loadGuestPrefs,
  loadLocalWeightUnit,
  MetricType,
  notifyOfflineStore,
  removeGuestSession,
  removeQueuedSession,
  saveGuestPrefs,
  saveLocalWeightUnit,
  subscribeOfflineStore,
} from "@/lib/offline-store";
import type { WeightUnit } from "@/lib/units";
import type { ExperienceLevel, TrainingGoal } from "@/models/UserProfile";

export interface ScheduleOverride {
  week: number;
  dayIndex: number;
  slotType: string;
  completed?: boolean;
}

export interface UserProfileData {
  uid: string;
  email: string;
  displayName: string;
  photoURL?: string;
  role: "user" | "admin";
  isAdmin?: boolean;
  startDate: string;
  defaultMode: "home" | "gym";
  weightUnit: WeightUnit;
  currentCycle: number;
  trainingGoal: TrainingGoal;
  experienceLevel: ExperienceLevel;
  daysPerWeek?: number;
  sessionMinutes?: number;
  equipmentAccess: string[];
  excludedJoints: string[];
  activeProgramKey: string;
  onboardingCompleted: boolean;
  showOnLeaderboard?: boolean;
  isBanned?: boolean;
  banReason?: string;
  scheduleOverrides: ScheduleOverride[];
}

export interface BanStatus {
  banned: boolean;
  reason?: string;
  emailBlocked?: boolean;
}

export interface TrainingPreferences {
  defaultMode: "home" | "gym";
  trainingGoal: TrainingGoal;
  experienceLevel: ExperienceLevel;
  daysPerWeek: number;
  sessionMinutes: number;
  equipmentAccess: string[];
  excludedJoints: string[];
  activeProgramKey: string;
  onboardingCompleted: boolean;
}

export interface ProgramExerciseDTO {
  exerciseId: string;
  order: number;
  bodyPart: string;
  isFinisher: boolean;
  supersetGroup?: string;
  targetSets?: number;
  targetReps?: string;
  restSeconds?: number;
  targetRpe?: string;
  movementPattern?: string;
  jointStress?: string[];
  homeName: string;
  homeAssetId?: string;
  homeAssetUrl?: string;
  homeMetricType?: MetricType;
  gymName: string;
  gymAssetId?: string;
  gymAssetUrl?: string;
  gymMetricType?: MetricType;
}

export interface ProgramDayDTO {
  dayId: string;
  code: string;
  title: string;
  muscleFocus: string;
  exercises: ProgramExerciseDTO[];
}

export interface ProgramTemplateDTO {
  key: string;
  name: string;
  description: string;
  trackCategory: string;
  difficulty: "beginner" | "intermediate" | "advanced";
  weeks: number;
  daysPerWeek: number;
  isSystem: boolean;
  ownerUid?: string;
  days: ProgramDayDTO[];
}

interface AppContextValue {
  firebaseUser: User | null;
  authLoading: boolean;
  isFirebaseConfigured: boolean;
  profile: UserProfileData | null;
  banStatus: BanStatus | null;
  trainingPrefs: TrainingPreferences;
  updateTrainingPrefs: (patch: Partial<TrainingPreferences>) => Promise<void>;
  weightUnit: WeightUnit;
  setWeightUnit: (unit: WeightUnit) => Promise<void>;
  isOnline: boolean;
  pendingSyncCount: number;
  guestSessionCount: number;
  refreshPendingSync: () => void;
  syncOfflineSessions: () => Promise<number>;
  claimGuestSessions: () => Promise<number>;
  discardGuestSessions: () => void;
  loginWithGoogle: () => Promise<void>;
  logout: () => Promise<void>;
  authFetch: (url: string, init?: RequestInit) => Promise<Response>;
  updateProfile: (patch: Partial<UserProfileData>) => Promise<void>;
  refreshProfile: () => Promise<void>;
  setProfileState: (next: UserProfileData | null) => void;
  activeProgram: ProgramTemplateDTO | null;
  programDays: ProgramDayDTO[];
  phases: PhaseConfig[];
  warmup: WarmupCoolDownItem[];
  cooldown: WarmupCoolDownItem[];
  refreshProgram: (keyOverride?: string) => Promise<void>;
}

const AppContext = createContext<AppContextValue | null>(null);

function subscribeOnline(cb: () => void) {
  window.addEventListener("online", cb);
  window.addEventListener("offline", cb);
  return () => {
    window.removeEventListener("online", cb);
    window.removeEventListener("offline", cb);
  };
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState<boolean>(isFirebaseConfigured);
  const [profile, setProfile] = useState<UserProfileData | null>(null);
  const [banStatus, setBanStatus] = useState<BanStatus | null>(null);
  const [activeProgram, setActiveProgram] = useState<ProgramTemplateDTO | null>(null);

  const isClient = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false
  );
  const guestPrefs = useSyncExternalStore(
    subscribeOfflineStore,
    loadGuestPrefs,
    () => DEFAULT_GUEST_PREFS
  );
  const localUnit = useSyncExternalStore(
    subscribeOfflineStore,
    loadLocalWeightUnit,
    () => "kg" as WeightUnit
  );
  const pendingSyncCount = useSyncExternalStore(
    subscribeOfflineStore,
    getPendingSyncCount,
    () => 0
  );
  const guestSessionCount = useSyncExternalStore(
    subscribeOfflineStore,
    getGuestSessionCount,
    () => 0
  );

  const isOnline = useSyncExternalStore(
    subscribeOnline,
    () => (typeof navigator !== "undefined" ? navigator.onLine : true),
    () => true
  );

  const activeProgramKey =
    profile?.activeProgramKey || guestPrefs.activeProgramKey || "transform8";

  const refreshPendingSync = useCallback(() => {
    notifyOfflineStore();
  }, []);

  const refreshProgram = useCallback(
    async (keyOverride?: string) => {
      const targetKey = keyOverride || activeProgramKey;
      try {
        const res = await fetch(`/api/program?key=${encodeURIComponent(targetKey)}`);
        if (res.ok) {
          const data = await res.json();
          if (data.program) {
            setActiveProgram(data.program);
          } else if (data.days) {
            setActiveProgram({
              key: targetKey,
              name: "TRANSFORM8 Classic",
              description: "",
              trackCategory: "transformation",
              difficulty: "intermediate",
              weeks: 8,
              daysPerWeek: data.days.length,
              isSystem: true,
              days: data.days,
            });
          }
        }
      } catch (e) {
        console.error("Failed to fetch program:", e);
      }
    },
    [activeProgramKey]
  );

  useEffect(() => {
    if (!isClient) return;
    let active = true;
    const controller = new AbortController();
    fetch(`/api/program?key=${encodeURIComponent(activeProgramKey)}`, {
      signal: controller.signal,
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data) return;
        if (data.program) {
          setActiveProgram(data.program);
        }
      })
      .catch((e: unknown) => {
        if (e instanceof DOMException && e.name === "AbortError") return;
        console.error("Failed to fetch program:", e);
      });
    return () => {
      active = false;
      controller.abort();
    };
  }, [activeProgramKey, isClient]);

  const authFetch = useCallback(
    async (url: string, init?: RequestInit) => {
      const token = firebaseUser ? await firebaseUser.getIdToken() : "";
      const headers = new Headers(init?.headers || {});
      if (token) {
        headers.set("Authorization", `Bearer ${token}`);
      }
      if (!headers.has("Content-Type") && init?.body) {
        headers.set("Content-Type", "application/json");
      }
      return fetch(url, { ...init, headers });
    },
    [firebaseUser]
  );

  const syncOfflineSessions = useCallback(async () => {
    if (!firebaseUser || (typeof navigator !== "undefined" && !navigator.onLine)) {
      refreshPendingSync();
      return 0;
    }

    const queued = getSyncQueue();
    if (queued.length === 0) {
      refreshPendingSync();
      return 0;
    }

    let synced = 0;
    for (const payload of queued) {
      try {
        const res = await authFetch("/api/sessions", {
          method: "POST",
          body: JSON.stringify(payload),
        });
        if (res.ok) {
          removeQueuedSession(payload.clientSessionId);
          synced++;
        }
      } catch {
        // leave in queue for next retry
      }
    }

    refreshPendingSync();
    return synced;
  }, [firebaseUser, authFetch, refreshPendingSync]);

  const claimGuestSessions = useCallback(async () => {
    if (!firebaseUser || (typeof navigator !== "undefined" && !navigator.onLine)) {
      refreshPendingSync();
      return 0;
    }
    const guest = getGuestSessions();
    if (guest.length === 0) return 0;

    let claimed = 0;
    for (const payload of guest) {
      try {
        const res = await authFetch("/api/sessions", {
          method: "POST",
          body: JSON.stringify(payload),
        });
        if (res.ok) {
          removeGuestSession(payload.clientSessionId);
          claimed++;
        }
      } catch {
        // leave remaining guest items for retry
      }
    }

    refreshPendingSync();
    return claimed;
  }, [firebaseUser, authFetch, refreshPendingSync]);

  const discardGuestSessions = useCallback(() => {
    clearGuestSessions();
    refreshPendingSync();
  }, [refreshPendingSync]);

  useEffect(() => {
    if (!isFirebaseConfigured) return;
    if (!auth) {
      Promise.resolve().then(() => setAuthLoading(false));
      return;
    }

    const unsub = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (user) {
        try {
          const token = await user.getIdToken();
          const res = await fetch("/api/profile", {
            headers: { Authorization: `Bearer ${token}` },
          });
          if (res.ok) {
            const data = await res.json();
            setProfile(data.user);
            setBanStatus(null);
            if (data.user?.weightUnit === "kg" || data.user?.weightUnit === "lbs") {
              saveLocalWeightUnit(data.user.weightUnit);
            }
          } else if (res.status === 403) {
            const data = await res.json().catch(() => ({}));
            if (data?.code === "BANNED" || data?.code === "EMAIL_BLOCKED") {
              setProfile(null);
              setBanStatus({
                banned: true,
                reason: data.banReason || data.error || "Account suspended by admin",
                emailBlocked: data.code === "EMAIL_BLOCKED",
              });
            }
          }
        } catch (err) {
          console.error("Failed to load profile:", err);
        }
      } else {
        setProfile(null);
        setBanStatus(null);
      }
      setAuthLoading(false);
    });

    return () => unsub();
  }, []);

  useEffect(() => {
    if (!firebaseUser || !isOnline) return;
    let active = true;
    Promise.resolve().then(() => {
      if (active) void syncOfflineSessions();
    });
    return () => {
      active = false;
    };
  }, [firebaseUser, isOnline, syncOfflineSessions]);

  const updateProfile = useCallback(
    async (patch: Partial<UserProfileData>) => {
      if (!firebaseUser) return;
      const res = await authFetch("/api/profile", {
        method: "PATCH",
        body: JSON.stringify(patch),
      });
      if (res.ok) {
        const data = await res.json();
        setProfile(data.user);
      }
    },
    [firebaseUser, authFetch]
  );

  const trainingPrefs: TrainingPreferences = {
    defaultMode: profile?.defaultMode || guestPrefs.defaultMode || "home",
    trainingGoal: (profile?.trainingGoal || guestPrefs.trainingGoal || "recomp") as TrainingGoal,
    experienceLevel: (profile?.experienceLevel || guestPrefs.experienceLevel || "beginner") as ExperienceLevel,
    daysPerWeek: profile?.daysPerWeek || guestPrefs.daysPerWeek || 4,
    sessionMinutes: profile?.sessionMinutes || guestPrefs.sessionMinutes || 45,
    equipmentAccess: profile?.equipmentAccess?.length
      ? profile.equipmentAccess
      : guestPrefs.equipmentAccess,
    excludedJoints: profile?.excludedJoints ?? guestPrefs.excludedJoints,
    activeProgramKey,
    onboardingCompleted: Boolean(profile?.onboardingCompleted),
  };

  const updateTrainingPrefs = useCallback(
    async (patch: Partial<TrainingPreferences>) => {
      saveGuestPrefs(patch);
      if (firebaseUser) {
        await updateProfile(patch);
      }
      if (patch.activeProgramKey) {
        await refreshProgram(patch.activeProgramKey);
      }
    },
    [firebaseUser, updateProfile, refreshProgram]
  );

  const weightUnit: WeightUnit = profile?.weightUnit || localUnit;

  const setWeightUnit = useCallback(
    async (unit: WeightUnit) => {
      saveLocalWeightUnit(unit);
      if (firebaseUser) {
        await updateProfile({ weightUnit: unit });
      }
    },
    [firebaseUser, updateProfile]
  );

  const refreshProfile = useCallback(async () => {
    if (!firebaseUser) return;
    try {
      const res = await authFetch("/api/profile");
      if (res.ok) {
        const data = await res.json();
        setProfile(data.user);
        setBanStatus(null);
      }
    } catch {
      // ignore
    }
  }, [firebaseUser, authFetch]);

  const loginWithGoogle = useCallback(async () => {
    await signInWithGoogle();
  }, []);

  const logout = useCallback(async () => {
    await signOut();
    setProfile(null);
    setBanStatus(null);
  }, []);

  return (
    <AppContext.Provider
      value={{
        firebaseUser,
        authLoading,
        isFirebaseConfigured,
        profile,
        banStatus,
        trainingPrefs,
        updateTrainingPrefs,
        weightUnit,
        setWeightUnit,
        isOnline,
        pendingSyncCount,
        guestSessionCount,
        refreshPendingSync,
        syncOfflineSessions,
        claimGuestSessions,
        discardGuestSessions,
        loginWithGoogle,
        logout,
        authFetch,
        updateProfile,
        refreshProfile,
        setProfileState: setProfile,
        activeProgram,
        programDays: activeProgram?.days || [],
        phases: PHASES,
        warmup: WARMUP_ITEMS,
        cooldown: COOLDOWN_ITEMS,
        refreshProgram,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used inside AppProvider");
  return ctx;
}
