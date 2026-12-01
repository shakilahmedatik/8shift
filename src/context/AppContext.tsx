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
  getGuestSessions,
  getSyncQueue,
  loadLocalWeightUnit,
  MetricType,
  removeQueuedSession,
  saveLocalWeightUnit,
} from "@/lib/offline-store";
import type { WeightUnit } from "@/lib/units";

export interface ScheduleOverride {
  week: number;
  dayIndex: number;
  slotType: "A" | "B" | "C" | "D" | "Walk" | "Mobility" | "ActiveRec" | "Rest";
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
  showOnLeaderboard?: boolean;
  isBanned?: boolean;
  scheduleOverrides: ScheduleOverride[];
}

export interface ProgramExerciseDTO {
  exerciseId: string;
  order: number;
  bodyPart: string;
  isFinisher: boolean;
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
  dayId: "A" | "B" | "C" | "D";
  code: string;
  title: string;
  muscleFocus: string;
  exercises: ProgramExerciseDTO[];
}

interface AppContextValue {
  firebaseUser: User | null;
  authLoading: boolean;
  isFirebaseConfigured: boolean;
  profile: UserProfileData | null;
  weightUnit: WeightUnit;
  setWeightUnit: (unit: WeightUnit) => Promise<void>;
  isOnline: boolean;
  pendingSyncCount: number;
  refreshPendingSync: () => void;
  syncOfflineSessions: () => Promise<number>;
  loginWithGoogle: () => Promise<void>;
  logout: () => Promise<void>;
  authFetch: (url: string, init?: RequestInit) => Promise<Response>;
  updateProfile: (patch: Partial<UserProfileData>) => Promise<void>;
  programDays: ProgramDayDTO[];
  phases: PhaseConfig[];
  warmup: WarmupCoolDownItem[];
  cooldown: WarmupCoolDownItem[];
  refreshProgram: () => Promise<void>;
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
  const [authLoading, setAuthLoading] = useState<boolean>(() =>
    Boolean(isFirebaseConfigured && auth)
  );
  const [profile, setProfile] = useState<UserProfileData | null>(null);
  const [localUnit, setLocalUnit] = useState<WeightUnit>(() => loadLocalWeightUnit());
  const [programDays, setProgramDays] = useState<ProgramDayDTO[]>([]);
  const [pendingSyncCount, setPendingSyncCount] = useState<number>(0);

  const isOnline = useSyncExternalStore(
    subscribeOnline,
    () => (typeof navigator !== "undefined" ? navigator.onLine : true),
    () => true
  );

  const refreshPendingSync = useCallback(() => {
    setPendingSyncCount(getSyncQueue().length + getGuestSessions().length);
  }, []);

  const refreshProgram = useCallback(async () => {
    try {
      const res = await fetch("/api/program");
      if (res.ok) {
        const data = await res.json();
        setProgramDays(data.days || []);
      }
    } catch (e) {
      console.error("Failed to fetch program:", e);
    }
  }, []);

  useEffect(() => {
    let active = true;
    fetch("/api/program")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && data) {
          setProgramDays(data.days || []);
        }
      })
      .catch((e) => console.error("Failed to fetch program:", e));
    return () => {
      active = false;
    };
  }, []);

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
    const guest = getGuestSessions();
    const all = [...guest, ...queued];
    if (all.length === 0) {
      refreshPendingSync();
      return 0;
    }

    let synced = 0;
    for (const payload of all) {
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

    if (guest.length > 0 && synced >= guest.length) {
      clearGuestSessions();
    }
    refreshPendingSync();
    return synced;
  }, [firebaseUser, authFetch, refreshPendingSync]);

  useEffect(() => {
    if (!isFirebaseConfigured || !auth) {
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
            if (data.user?.weightUnit === "kg" || data.user?.weightUnit === "lbs") {
              setLocalUnit(data.user.weightUnit);
              saveLocalWeightUnit(data.user.weightUnit);
            }
          }
        } catch (err) {
          console.error("Failed to load profile:", err);
        }
      } else {
        setProfile(null);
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

  const weightUnit: WeightUnit = profile?.weightUnit || localUnit;

  const setWeightUnit = useCallback(
    async (unit: WeightUnit) => {
      setLocalUnit(unit);
      saveLocalWeightUnit(unit);
      if (firebaseUser) {
        await updateProfile({ weightUnit: unit });
      }
    },
    [firebaseUser, updateProfile]
  );

  const loginWithGoogle = useCallback(async () => {
    await signInWithGoogle();
  }, []);

  const logout = useCallback(async () => {
    await signOut();
    setProfile(null);
  }, []);

  return (
    <AppContext.Provider
      value={{
        firebaseUser,
        authLoading,
        isFirebaseConfigured,
        profile,
        weightUnit,
        setWeightUnit,
        isOnline,
        pendingSyncCount,
        refreshPendingSync,
        syncOfflineSessions,
        loginWithGoogle,
        logout,
        authFetch,
        updateProfile,
        programDays,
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
