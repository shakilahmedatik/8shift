"use client";

import React, {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
} from "react";
import { onAuthStateChanged, User } from "firebase/auth";
import {
  auth,
  isFirebaseConfigured,
  signInWithGoogle,
  signOut,
} from "@/lib/firebase-client";
import { DICT, DictKey, Lang } from "@/lib/i18n";
import {
  PHASES,
  WARMUP_ITEMS,
  COOLDOWN_ITEMS,
  PhaseConfig,
  WarmupCoolDownItem,
} from "@/lib/program-data";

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
  language: Lang;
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
  gymName: string;
  gymAssetId?: string;
  gymAssetUrl?: string;
}

export interface ProgramDayDTO {
  dayId: "A" | "B" | "C" | "D";
  code: string;
  titleEn: string;
  titleBn: string;
  muscleFocusEn: string;
  muscleFocusBn: string;
  exercises: ProgramExerciseDTO[];
}

interface AppContextValue {
  firebaseUser: User | null;
  authLoading: boolean;
  isFirebaseConfigured: boolean;
  profile: UserProfileData | null;
  lang: Lang;
  setLang: (lang: Lang) => void;
  t: (key: DictKey) => string;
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

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState<boolean>(true);
  const [profile, setProfile] = useState<UserProfileData | null>(null);
  const [lang, setLangState] = useState<Lang>("en");
  const [programDays, setProgramDays] = useState<ProgramDayDTO[]>([]);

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
    refreshProgram();
  }, [refreshProgram]);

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

  useEffect(() => {
    if (!isFirebaseConfigured || !auth) {
      setAuthLoading(false);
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
            if (data.user?.language === "bn" || data.user?.language === "en") {
              setLangState(data.user.language);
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

  const setLang = useCallback(
    (newLang: Lang) => {
      setLangState(newLang);
      if (firebaseUser) {
        updateProfile({ language: newLang });
      }
    },
    [firebaseUser, updateProfile]
  );

  const t = useCallback(
    (key: DictKey) => {
      return DICT[key]?.[lang] ?? DICT[key]?.en ?? key;
    },
    [lang]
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
        lang,
        setLang,
        t,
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
