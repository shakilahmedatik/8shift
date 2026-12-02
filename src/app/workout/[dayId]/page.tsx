"use client";

import React, { Suspense, useEffect, useState, useMemo, useRef, useCallback } from "react";
import { useParams, useSearchParams, useRouter } from "next/navigation";
import {
  Check,
  Clock,
  ChevronDown,
  ChevronUp,
  Home as HomeIcon,
  Building2,
  ArrowLeftRight,
  Timer,
  SkipForward,
  Save,
  Sparkles,
  X,
  Search,
  Maximize2,
  Plus,
  Trash2,
  Calculator,
  Sun,
  Play,
  Square,
  TrendingUp,
  CloudOff,
  LogIn,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import { useApp, ProgramExerciseDTO, ProgramTemplateDTO } from "@/context/AppContext";
import { getPhaseForWeek, RPE_SCALE } from "@/lib/program-data";
import { MediaPreview } from "@/components/MediaPreview";
import { ExerciseModal } from "@/components/ExerciseModal";
import { PlateCalculatorModal } from "@/components/PlateCalculatorModal";
import { GuidedRoutineTimer } from "@/components/GuidedRoutineTimer";
import {
  clearDraft,
  enqueueSessionSync,
  loadDraft,
  makeDraftKey,
  MetricType,
  OfflineExerciseEntry,
  OfflineSetEntry,
  PendingSessionPayload,
  saveDraft,
  saveGuestSession,
  SetType,
} from "@/lib/offline-store";
import {
  displayToKg,
  estimateOneRepMax,
  kgToDisplay,
} from "@/lib/units";
import type { LastExerciseSnapshot } from "@/app/api/sessions/route";

interface AssetOption {
  _id: string;
  name: string;
  bodyPart: string;
  format: "gif" | "mp4" | "jpg" | "png";
  url: string;
  primaryMuscle?: string;
  equipment?: string[];
  difficulty?: string;
  formCues?: string[];
  metricType?: MetricType;
  matchReasons?: string[];
  jointCaution?: string;
  equipmentMatch?: boolean;
}

const SET_TYPE_ORDER: SetType[] = ["working", "warmup", "dropset", "amrap"];
const SET_TYPE_BADGE: Record<SetType, { label: string; cls: string }> = {
  working: { label: "#", cls: "bg-zinc-800 text-zinc-200" },
  warmup: { label: "W", cls: "bg-sky-500/20 text-sky-300 border border-sky-500/30" },
  dropset: { label: "D", cls: "bg-purple-500/20 text-purple-300 border border-purple-500/30" },
  amrap: { label: "A+", cls: "bg-amber-500/20 text-amber-300 border border-amber-500/30" },
};

function playBeep(freq = 880, duration = 0.22) {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext })
        .webkitAudioContext;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.value = freq;
    gain.gain.value = 0.14;
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + duration);
  } catch {
    // ignore audio errors
  }
}

function vibratePulse() {
  try {
    if (typeof navigator !== "undefined" && "vibrate" in navigator) {
      navigator.vibrate([180, 90, 180]);
    }
  } catch {
    // ignore vibration errors
  }
}

function createDefaultExerciseEntry(
  ex: ProgramExerciseDTO,
  mode: "home" | "gym",
  phaseTargetSets: number,
  lastByExercise: Record<string, LastExerciseSnapshot>
): OfflineExerciseEntry {
  const metricType: MetricType =
    (mode === "gym" ? ex.gymMetricType : ex.homeMetricType) || "weight_reps";
  const last = lastByExercise[ex.exerciseId];
  const setsCount = ex.targetSets && ex.targetSets > 0 ? ex.targetSets : phaseTargetSets;
  const parsedTargetRep = ex.targetReps
    ? parseInt(ex.targetReps, 10)
    : NaN;
  const fallbackReps =
    metricType === "seconds"
      ? 0
      : Number.isFinite(parsedTargetRep) && parsedTargetRep > 0
      ? parsedTargetRep
      : 10;
  const defaultWeight = last?.suggestedWeightKg || 0;
  const defaultReps = last?.suggestedReps || fallbackReps;
  const defaultDur =
    metricType === "seconds"
      ? Math.max(20, last?.topDurationSec || (Number.isFinite(parsedTargetRep) ? parsedTargetRep : 30))
      : undefined;

  return {
    exerciseId: ex.exerciseId,
    exerciseName: mode === "gym" ? ex.gymName : ex.homeName,
    mode,
    metricType,
    assetUrl: mode === "gym" ? ex.gymAssetUrl : ex.homeAssetUrl,
    sets: Array.from({ length: setsCount }, (_, i) => ({
      setNumber: i + 1,
      setType: "working",
      metricType,
      weightKg: defaultWeight,
      reps: defaultReps,
      durationSec: defaultDur,
      distanceM: metricType === "distance" ? last?.topDistanceM || 25 : undefined,
      completed: false,
    })),
  };
}

function WorkoutPlayerInner() {
  const params = useParams<{ dayId: string }>();
  const searchParams = useSearchParams();
  const router = useRouter();
  const dayId = decodeURIComponent(params.dayId || "A");

  const {
    firebaseUser,
    profile,
    trainingPrefs,
    weightUnit,
    isOnline,
    refreshPendingSync,
    authFetch,
    activeProgram,
    warmup,
    cooldown,
    loginWithGoogle,
  } = useApp();

  const programKey =
    searchParams.get("programKey") ||
    trainingPrefs.activeProgramKey ||
    "transform8";

  const [overrideProgram, setOverrideProgram] =
    useState<ProgramTemplateDTO | null>(null);

  useEffect(() => {
    if (!programKey || activeProgram?.key === programKey) return;
    let active = true;
    fetch(`/api/program?key=${encodeURIComponent(programKey)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (active && d?.program) setOverrideProgram(d.program);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [programKey, activeProgram?.key]);

  const currentProgram =
    activeProgram?.key === programKey ? activeProgram : overrideProgram || activeProgram;
  const totalWeeks = currentProgram?.weeks || 8;
  const isTransform8 = programKey.startsWith("transform8");

  const initialWeek = Math.max(
    1,
    Math.min(52, Number(searchParams.get("week")) || 1)
  );
  const initialMode =
    searchParams.get("mode") === "gym" || trainingPrefs.defaultMode === "gym"
      ? "gym"
      : "home";
  const cycleNumber = profile?.currentCycle || 1;
  const scope = firebaseUser?.uid || "guest";

  const [week, setWeek] = useState<number>(initialWeek);
  const [sessionMode, setSessionMode] = useState<"home" | "gym">(initialMode);
  const [warmupOpen, setWarmupOpen] = useState(false);
  const [cooldownOpen, setCooldownOpen] = useState(false);
  const [warmupDone, setWarmupDone] = useState<Record<string, boolean>>({});
  const [cooldownDone, setCooldownDone] = useState<Record<string, boolean>>({});
  const [exercisesOverride, setExercisesOverride] = useState<OfflineExerciseEntry[] | null>(null);
  const [sessionRpe, setSessionRpe] = useState<number>(7);
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [draftSavedAt, setDraftSavedAt] = useState<string | null>(null);

  // Previous session ghost history + progression hints
  const [lastByExercise, setLastByExercise] = useState<
    Record<string, LastExerciseSnapshot>
  >({});

  // Timestamp-accurate Rest Timer
  const [restEndMs, setRestEndMs] = useState<number | null>(null);
  const [restRemaining, setRestRemaining] = useState<number>(0);

  // Continuous 3-sec Eccentric Tempo Pacer
  const [tempoRunning, setTempoRunning] = useState<boolean>(false);
  const [tempoBeat, setTempoBeat] = useState<number>(3);

  // Live Hold Stopwatch for timed ("seconds") exercises
  const [holdTarget, setHoldTarget] = useState<{
    exIdx: number;
    setIdx: number;
    startedAt: number;
  } | null>(null);
  const [holdElapsed, setHoldElapsed] = useState<number>(0);

  // Screen Wake Lock
  const [wakeLockActive, setWakeLockActive] = useState(false);
  const wakeLockRef = useRef<WakeLockSentinel | null>(null);

  // Modals
  const [swapTargetIdx, setSwapTargetIdx] = useState<number | null>(null);
  const [swapMode, setSwapMode] = useState<"smart" | "library">("smart");
  const [jointSafeOnly, setJointSafeOnly] = useState(true);
  const [swapQuery, setSwapQuery] = useState("");
  const [swapAssets, setSwapAssets] = useState<AssetOption[]>([]);
  const [calcTarget, setCalcTarget] = useState<{
    name: string;
    weightKg: number;
    reps: number;
  } | null>(null);
  const [fullscreenEx, setFullscreenEx] = useState<{
    name: string;
    url?: string;
    bodyPart?: string;
  } | null>(null);

  const startTimeRef = useRef<number>(0);
  useEffect(() => {
    startTimeRef.current = Date.now();
  }, []);

  const phase = getPhaseForWeek(week);
  const targetSets = isTransform8 && week === 8 ? Math.ceil(phase.sets / 2) : phase.sets;
  const dayTemplate = useMemo(() => {
    const dayList = currentProgram?.days || [];
    return (
      dayList.find(
        (d) => d.dayId.toLowerCase() === dayId.toLowerCase()
      ) || dayList[0]
    );
  }, [currentProgram?.days, dayId]);

  const draftKey = useMemo(
    () => makeDraftKey(scope, programKey, cycleNumber, week, dayTemplate?.dayId || dayId),
    [scope, programKey, cycleNumber, week, dayTemplate?.dayId, dayId]
  );

  const defaultExercises: OfflineExerciseEntry[] = dayTemplate
    ? dayTemplate.exercises.map((ex) =>
        createDefaultExerciseEntry(ex, sessionMode, targetSets, lastByExercise)
      )
    : [];

  const exercisesState = exercisesOverride ?? defaultExercises;

  // Hydrate from local draft first, then server session/history
  useEffect(() => {
    if (!dayTemplate) return;
    let active = true;

    const local = loadDraft(draftKey);
    if (local && local.exercises?.length) {
      Promise.resolve().then(() => {
        if (!active) return;
        setExercisesOverride(local.exercises);
        setWarmupDone(local.warmupDone || {});
        setCooldownDone(local.cooldownDone || {});
        setSessionRpe(local.sessionRpe || 7);
        setNotes(local.notes || "");
      });
    }

    if (!firebaseUser) return () => { active = false; };

    authFetch(`/api/sessions?programKey=${encodeURIComponent(programKey)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!active || !data) return;
        if (data.lastByExercise) {
          setLastByExercise(data.lastByExercise);
        }
        // Only overwrite state from server if there is no unsaved local draft
        if (local && local.exercises?.length) return;

        const existing = (data.sessions || []).find(
          (s: { programKey?: string; cycleNumber?: number; week: number; dayId: string }) =>
            (s.programKey || "transform8") === programKey &&
            (s.cycleNumber || 1) === cycleNumber &&
            s.week === week &&
            s.dayId === (dayTemplate.dayId || dayId)
        );
        if (existing && existing.exercises?.length) {
          setExercisesOverride(
            dayTemplate.exercises.map((ex) => {
              const savedEx = existing.exercises.find(
                (e: { exerciseId: string }) => e.exerciseId === ex.exerciseId
              );
              if (savedEx) {
                const metricType: MetricType =
                  savedEx.metricType ||
                  (savedEx.mode === "gym" ? ex.gymMetricType : ex.homeMetricType) ||
                  "weight_reps";
                return {
                  exerciseId: ex.exerciseId,
                  exerciseName: savedEx.exerciseName,
                  mode: savedEx.mode || sessionMode,
                  metricType,
                  assetUrl:
                    savedEx.swappedAssetUrl ||
                    (savedEx.mode === "gym" ? ex.gymAssetUrl : ex.homeAssetUrl),
                  sets: (savedEx.sets || []).map((st: OfflineSetEntry) => ({
                    ...st,
                    setType: st.setType || "working",
                    metricType: st.metricType || metricType,
                  })),
                };
              }
              return createDefaultExerciseEntry(ex, sessionMode, targetSets, data.lastByExercise || {});
            })
          );
          if (existing.sessionRpe) setSessionRpe(existing.sessionRpe);
          if (existing.notes) setNotes(existing.notes);
        } else {
          setExercisesOverride(null);
        }
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, [
    dayTemplate,
    draftKey,
    programKey,
    cycleNumber,
    week,
    dayId,
    sessionMode,
    targetSets,
    firebaseUser,
    authFetch,
  ]);

  // Persist local draft whenever user edits workout state
  const persistDraft = useCallback(
    (
      nextExercises: OfflineExerciseEntry[],
      nextWarmup = warmupDone,
      nextCooldown = cooldownDone,
      nextRpe = sessionRpe,
      nextNotes = notes
    ) => {
      saveDraft({
        key: draftKey,
        programKey,
        cycleNumber,
        week,
        dayId: dayTemplate?.dayId || dayId,
        mode: sessionMode,
        startedAt: startTimeRef.current || Date.now(),
        updatedAt: Date.now(),
        warmupDone: nextWarmup,
        cooldownDone: nextCooldown,
        exercises: nextExercises,
        sessionRpe: nextRpe,
        notes: nextNotes,
      });
      setDraftSavedAt(
        new Date().toLocaleTimeString("en-US", {
          hour: "2-digit",
          minute: "2-digit",
        })
      );
    },
    [
      draftKey,
      programKey,
      cycleNumber,
      week,
      dayTemplate?.dayId,
      dayId,
      sessionMode,
      warmupDone,
      cooldownDone,
      sessionRpe,
      notes,
    ]
  );

  // Timestamp-accurate rest timer (survives tab backgrounding)
  useEffect(() => {
    if (restEndMs === null) return;
    const tick = () => {
      const rem = Math.max(0, Math.ceil((restEndMs - Date.now()) / 1000));
      setRestRemaining(rem);
      if (rem <= 0) {
        setRestEndMs(null);
        playBeep(920, 0.25);
        vibratePulse();
      }
    };
    tick();
    const id = setInterval(tick, 400);
    return () => clearInterval(id);
  }, [restEndMs]);

  // Continuous 3-second eccentric tempo pacer
  useEffect(() => {
    if (!tempoRunning) return;
    const id = setInterval(() => {
      setTempoBeat((prev) => {
        if (prev <= 1) {
          playBeep(1040, 0.14);
          return 3;
        }
        playBeep(640, 0.08);
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [tempoRunning]);

  // Live hold stopwatch for timed sets
  useEffect(() => {
    if (!holdTarget) return;
    const id = setInterval(() => {
      setHoldElapsed(Math.floor((Date.now() - holdTarget.startedAt) / 1000));
    }, 250);
    return () => clearInterval(id);
  }, [holdTarget]);

  // Cleanup Wake Lock on unmount
  useEffect(() => {
    return () => {
      wakeLockRef.current?.release().catch(() => {});
    };
  }, []);

  async function toggleWakeLock() {
    if (wakeLockActive) {
      await wakeLockRef.current?.release().catch(() => {});
      wakeLockRef.current = null;
      setWakeLockActive(false);
      return;
    }
    try {
      if ("wakeLock" in navigator) {
        wakeLockRef.current = await navigator.wakeLock.request("screen");
        wakeLockRef.current.addEventListener("release", () => {
          setWakeLockActive(false);
        });
        setWakeLockActive(true);
      }
    } catch {
      setWakeLockActive(false);
    }
  }

  // Load smart swaps or library assets for swap modal
  useEffect(() => {
    if (swapTargetIdx === null) return;
    let active = true;
    const exDef = dayTemplate?.exercises[swapTargetIdx];
    const bp = exDef?.bodyPart || "";

    if (swapMode === "smart") {
      const p = new URLSearchParams();
      if (bp) p.set("bodyPart", bp);
      if (exDef?.movementPattern) p.set("movementPattern", exDef.movementPattern);
      if (trainingPrefs.equipmentAccess.length > 0) {
        p.set("equipment", trainingPrefs.equipmentAccess.join(","));
      }
      if (trainingPrefs.excludedJoints.length > 0) {
        p.set("excludeJoints", trainingPrefs.excludedJoints.join(","));
      }
      p.set("stage", trainingPrefs.experienceLevel);
      p.set("mode", sessionMode);
      p.set("jointSafeOnly", String(jointSafeOnly));
      if (swapQuery.trim()) p.set("q", swapQuery.trim());

      fetch(`/api/assets/smart-swap?${p.toString()}`)
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          if (active && d?.swaps) setSwapAssets(d.swaps);
        })
        .catch(() => {});
    } else {
      const p = new URLSearchParams({ limit: "24" });
      if (swapQuery.trim()) p.set("q", swapQuery.trim());
      else if (bp) p.set("bodyPart", bp);
      if (jointSafeOnly && trainingPrefs.excludedJoints.length > 0) {
        p.set("excludeJointStress", trainingPrefs.excludedJoints.join(","));
      }

      fetch(`/api/assets?${p.toString()}`)
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          if (active && d?.assets) setSwapAssets(d.assets);
        })
        .catch(() => {});
    }

    return () => {
      active = false;
    };
  }, [
    swapTargetIdx,
    swapMode,
    swapQuery,
    jointSafeOnly,
    dayTemplate,
    trainingPrefs.equipmentAccess,
    trainingPrefs.excludedJoints,
    trainingPrefs.experienceLevel,
    sessionMode,
  ]);

  const startRest = useCallback((seconds: number, nowMs: number) => {
    setRestEndMs(nowMs + seconds * 1000);
    setRestRemaining(seconds);
  }, []);

  function toggleModeForAll(newMode: "home" | "gym") {
    setSessionMode(newMode);
    if (!dayTemplate) return;
    const next = exercisesState.map((ex, i) => {
      const def = dayTemplate.exercises[i];
      if (!def) return ex;
      const nextMetric =
        (newMode === "gym" ? def.gymMetricType : def.homeMetricType) || ex.metricType;
      return {
        ...ex,
        mode: newMode,
        metricType: nextMetric,
        exerciseName: newMode === "gym" ? def.gymName : def.homeName,
        assetUrl: newMode === "gym" ? def.gymAssetUrl : def.homeAssetUrl,
      };
    });
    setExercisesOverride(next);
    persistDraft(next);
  }

  function updateExerciseList(next: OfflineExerciseEntry[]) {
    setExercisesOverride(next);
    persistDraft(next);
  }

  function updateSet(
    exIdx: number,
    setIdx: number,
    patch: Partial<OfflineSetEntry>,
    nowMs?: number
  ) {
    const next = exercisesState.map((ex, i) => {
      if (i !== exIdx) return ex;
      const nextSets = ex.sets.map((s, j) =>
        j === setIdx ? { ...s, ...patch } : s
      );
      return { ...ex, sets: nextSets };
    });
    updateExerciseList(next);

    if (patch.completed === true && nowMs) {
      const isSupersetFirstHalf = phase.hasSupersetLastTwo && exIdx === 4;
      if (!isSupersetFirstHalf) {
        startRest(phase.restSeconds, nowMs);
      }
    }
  }

  function cycleSetType(exIdx: number, setIdx: number) {
    const current = exercisesState[exIdx]?.sets[setIdx]?.setType || "working";
    const nextType =
      SET_TYPE_ORDER[(SET_TYPE_ORDER.indexOf(current) + 1) % SET_TYPE_ORDER.length];
    updateSet(exIdx, setIdx, { setType: nextType });
  }

  function addSet(exIdx: number) {
    const ex = exercisesState[exIdx];
    if (!ex) return;
    const lastSet = ex.sets[ex.sets.length - 1];
    const next = exercisesState.map((item, i) =>
      i !== exIdx
        ? item
        : {
            ...item,
            sets: [
              ...item.sets,
              {
                setNumber: item.sets.length + 1,
                setType: "working" as SetType,
                metricType: item.metricType,
                weightKg: lastSet?.weightKg || 0,
                reps: lastSet?.reps || 10,
                durationSec: lastSet?.durationSec,
                distanceM: lastSet?.distanceM,
                completed: false,
              },
            ],
          }
    );
    updateExerciseList(next);
  }

  function removeSet(exIdx: number, setIdx: number) {
    const ex = exercisesState[exIdx];
    if (!ex || ex.sets.length <= 1) return;
    const next = exercisesState.map((item, i) =>
      i !== exIdx
        ? item
        : {
            ...item,
            sets: item.sets
              .filter((_, j) => j !== setIdx)
              .map((s, idx) => ({ ...s, setNumber: idx + 1 })),
          }
    );
    updateExerciseList(next);
  }

  function switchExerciseMetric(exIdx: number, metricType: MetricType) {
    const next = exercisesState.map((ex, i) =>
      i !== exIdx
        ? ex
        : {
            ...ex,
            metricType,
            sets: ex.sets.map((s) => ({
              ...s,
              metricType,
              durationSec:
                metricType === "seconds" ? s.durationSec ?? 30 : s.durationSec,
              distanceM:
                metricType === "distance" ? s.distanceM ?? 25 : s.distanceM,
            })),
          }
    );
    updateExerciseList(next);
  }

  const toggleHoldStopwatch = useCallback(
    (exIdx: number, setIdx: number, nowMs: number) => {
      if (holdTarget && holdTarget.exIdx === exIdx && holdTarget.setIdx === setIdx) {
        const elapsed = Math.max(
          1,
          Math.floor((nowMs - holdTarget.startedAt) / 1000)
        );
        setHoldTarget(null);
        setHoldElapsed(0);
        updateSet(exIdx, setIdx, { durationSec: elapsed, completed: true }, nowMs);
        return;
      }
      setHoldElapsed(0);
      setHoldTarget({ exIdx, setIdx, startedAt: nowMs });
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [holdTarget, exercisesState]
  );

  async function handleSaveSession() {
    setSaving(true);
    setSavedMsg(null);
    const now = new Date();
    const durationMinutes = Math.max(
      1,
      Math.round((Date.now() - (startTimeRef.current || Date.now())) / 60000)
    );
    const resolvedDayId = dayTemplate?.dayId || dayId;
    const payload: PendingSessionPayload = {
      clientSessionId: `${scope}-${programKey}-c${cycleNumber}-w${week}-d${resolvedDayId}-${Date.now()}`,
      programKey,
      cycleNumber,
      week,
      dayId: resolvedDayId,
      mode: sessionMode,
      sessionDate: now.toISOString().slice(0, 10),
      startedAt: new Date(startTimeRef.current || Date.now()).toISOString(),
      completedAt: now.toISOString(),
      warmupCompleted: Object.values(warmupDone).some(Boolean),
      cooldownCompleted: Object.values(cooldownDone).some(Boolean),
      exercises: exercisesState.map((ex) => ({
        exerciseId: ex.exerciseId,
        exerciseName: ex.exerciseName,
        mode: ex.mode,
        metricType: ex.metricType,
        swappedAssetUrl: ex.assetUrl,
        sets: ex.sets,
      })),
      sessionRpe,
      durationMinutes,
      notes,
      completed: true,
    };

    try {
      if (!firebaseUser) {
        saveGuestSession(payload);
        clearDraft(draftKey);
        refreshPendingSync();
        setSavedMsg(
          "Saved locally in Guest Mode! Sign in with Google anytime to sync to the cloud."
        );
        return;
      }

      if (!isOnline) {
        enqueueSessionSync(payload);
        clearDraft(draftKey);
        refreshPendingSync();
        setSavedMsg(
          "Offline: Workout queued locally and will auto-sync as soon as connection returns."
        );
        return;
      }

      const res = await authFetch("/api/sessions", {
        method: "POST",
        body: JSON.stringify(payload),
      });

      if (res.ok) {
        clearDraft(draftKey);
        setSavedMsg("Session saved! Great work.");
        setTimeout(() => router.push("/"), 1200);
      } else {
        enqueueSessionSync(payload);
        refreshPendingSync();
        setSavedMsg("Network issue — workout saved in local sync queue.");
      }
    } catch {
      enqueueSessionSync(payload);
      refreshPendingSync();
      setSavedMsg("Connection dropped — workout saved locally for auto-sync.");
    } finally {
      setSaving(false);
    }
  }

  if (!dayTemplate) {
    return (
      <div className="py-12 text-center text-zinc-400 text-sm">
        Loading workout...
      </div>
    );
  }

  function renderExerciseCard(ex: OfflineExerciseEntry, exIdx: number) {
    const def = dayTemplate!.exercises[exIdx];
    const isSuperset = phase.hasSupersetLastTwo && exIdx >= 4;
    const isMainTempo = phase.has3SecEccentricMainLift && exIdx === 0;
    const last = lastByExercise[ex.exerciseId];

    // Best set e1RM
    const bestSet = ex.sets.reduce<OfflineSetEntry | null>((best, cur) => {
      if (cur.weightKg <= 0 || cur.reps <= 0) return best;
      const curE1rm = estimateOneRepMax(cur.weightKg, cur.reps);
      const bestE1rm = best ? estimateOneRepMax(best.weightKg, best.reps) : 0;
      return curE1rm > bestE1rm ? cur : best;
    }, null);
    const e1rmDisplay = bestSet
      ? kgToDisplay(estimateOneRepMax(bestSet.weightKg, bestSet.reps), weightUnit)
      : 0;

    return (
      <div
        key={ex.exerciseId}
        className={`rounded-2xl border p-4 space-y-3 bg-[#131318] ${
          isSuperset ? "border-[#FF4D2D]/40" : "border-zinc-800"
        }`}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5 mb-1">
              <span className="px-2 py-0.5 rounded-md bg-zinc-800 text-[11px] font-black">
                {isSuperset ? `5${exIdx === 4 ? "A" : "B"}` : `#${exIdx + 1}`}
              </span>
              {def?.isFinisher && (
                <span className="px-2 py-0.5 rounded-md bg-[#FF4D2D]/20 text-[#FF4D2D] text-[10px] font-black">
                  FINISHER
                </span>
              )}
              {isMainTempo && (
                <button
                  type="button"
                  onClick={() => {
                    setTempoBeat(3);
                    setTempoRunning((r) => !r);
                  }}
                  className={`px-2 py-0.5 rounded-md text-[10px] font-black flex items-center gap-1 transition ${
                    tempoRunning
                      ? "bg-sky-500 text-zinc-950 animate-pulse"
                      : "bg-sky-500/20 text-sky-300"
                  }`}
                >
                  <Timer className="w-3 h-3" />
                  {tempoRunning ? `LOWER: ${tempoBeat}s` : "3s ECCENTRIC PACER"}
                </button>
              )}
              {e1rmDisplay > 0 && ex.metricType === "weight_reps" && (
                <span className="px-2 py-0.5 rounded-md bg-lime-400/15 text-lime-300 text-[10px] font-bold">
                  Est. 1RM: {e1rmDisplay} {weightUnit}
                </span>
              )}
            </div>

            <h3 className="font-extrabold text-base">{ex.exerciseName}</h3>

            {/* Per-exercise prescription & Joint caution */}
            <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px]">
              {(def?.targetReps || def?.restSeconds || def?.targetRpe) && (
                <span className="px-2 py-0.5 rounded-md bg-zinc-900 border border-zinc-800 text-zinc-300 font-semibold">
                  Target: {def.targetSets || targetSets}×{def.targetReps || phase.reps} · Rest{" "}
                  {def.restSeconds || phase.restSeconds}s · RPE {def.targetRpe || phase.rpe}
                </span>
              )}
              {(def?.jointStress || []).some((j) =>
                trainingPrefs.excludedJoints.includes(j)
              ) && (
                <button
                  type="button"
                  onClick={() => {
                    setSwapMode("smart");
                    setJointSafeOnly(true);
                    setSwapQuery("");
                    setSwapTargetIdx(exIdx);
                  }}
                  className="px-2 py-0.5 rounded-md bg-amber-500/20 border border-amber-500/40 text-amber-200 font-bold inline-flex items-center gap-1"
                >
                  <ShieldAlert className="w-3 h-3" />
                  Joint caution (
                  {(def?.jointStress || [])
                    .filter((j) => trainingPrefs.excludedJoints.includes(j))
                    .join(", ")}
                  ) — Tap for Safe Swap
                </button>
              )}
            </div>

            {/* Previous session ghost summary & progression target */}
            {last && (
              <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px]">
                <span className="text-zinc-400">
                  Last (W{last.week}):{" "}
                  <strong className="text-zinc-200">
                    {last.metricType === "seconds"
                      ? `${last.topDurationSec}s`
                      : last.topWeightKg > 0
                      ? `${kgToDisplay(last.topWeightKg, weightUnit)} ${weightUnit} × ${last.topReps}`
                      : `${last.topReps} reps`}
                  </strong>
                </span>
                <span className="text-lime-400 flex items-center gap-1 font-semibold">
                  <TrendingUp className="w-3 h-3" />
                  {last.progressionNote}
                </span>
              </div>
            )}
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {ex.metricType === "weight_reps" && (
              <button
                type="button"
                onClick={() =>
                  setCalcTarget({
                    name: ex.exerciseName,
                    weightKg: bestSet?.weightKg || ex.sets[0]?.weightKg || 20,
                    reps: bestSet?.reps || ex.sets[0]?.reps || 8,
                  })
                }
                className="p-2 rounded-xl border border-zinc-700 bg-zinc-900 text-zinc-300 hover:border-zinc-500"
                title="Plate Calculator & Est. 1RM"
              >
                <Calculator className="w-3.5 h-3.5" />
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setSwapQuery("");
                setSwapTargetIdx(exIdx);
              }}
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-zinc-700 bg-zinc-900 text-xs font-semibold hover:border-zinc-500"
            >
              <ArrowLeftRight className="w-3.5 h-3.5" />
              Swap
            </button>
          </div>
        </div>

        {/* Media Preview + Metric Mode Switcher */}
        <div className="space-y-2">
          <button
            type="button"
            onClick={() =>
              setFullscreenEx({
                name: ex.exerciseName,
                url: ex.assetUrl,
                bodyPart: def?.bodyPart,
              })
            }
            className="group relative w-full text-left block"
          >
            <MediaPreview
              url={ex.assetUrl}
              alt={ex.exerciseName}
              className="w-full h-52 sm:h-64 border border-zinc-800 group-hover:border-[#FF4D2D] transition"
            />
            <span className="absolute top-2.5 right-2.5 p-2 rounded-xl bg-black/70 text-white opacity-80 group-hover:opacity-100 flex items-center gap-1 text-[11px] font-bold">
              <Maximize2 className="w-3.5 h-3.5" />
            </span>
          </button>

          <div className="flex items-center justify-between gap-2 text-[11px]">
            <div className="flex items-center gap-1">
              {(
                [
                  { id: "weight_reps", label: `${weightUnit} × Reps` },
                  { id: "reps", label: "BW Reps" },
                  { id: "seconds", label: "Timed (s)" },
                  { id: "distance", label: "Carry (m)" },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => switchExerciseMetric(exIdx, m.id)}
                  className={`px-2 py-0.5 rounded-md font-semibold border transition ${
                    ex.metricType === m.id
                      ? "bg-zinc-800 border-zinc-600 text-white"
                      : "border-transparent text-zinc-500 hover:text-zinc-300"
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => addSet(exIdx)}
              className="inline-flex items-center gap-1 text-zinc-400 hover:text-white font-semibold"
            >
              <Plus className="w-3 h-3" />
              Add Set
            </button>
          </div>
        </div>

        {/* Set-by-set table */}
        <div className="space-y-2">
          <div className="grid grid-cols-12 gap-1.5 text-[11px] font-semibold text-zinc-400 px-1">
            <div className="col-span-2">Set</div>
            {ex.metricType === "weight_reps" && (
              <>
                <div className="col-span-3">Weight ({weightUnit})</div>
                <div className="col-span-3">Reps</div>
                <div className="col-span-2 text-center">RPE</div>
              </>
            )}
            {ex.metricType === "reps" && (
              <>
                <div className="col-span-5">Reps Completed</div>
                <div className="col-span-3 text-center">RPE</div>
              </>
            )}
            {ex.metricType === "seconds" && (
              <>
                <div className="col-span-4">Hold (sec)</div>
                <div className="col-span-4 text-center">Stopwatch</div>
              </>
            )}
            {ex.metricType === "distance" && (
              <>
                <div className="col-span-4">Load ({weightUnit})</div>
                <div className="col-span-4">Meters</div>
              </>
            )}
            <div className="col-span-2 text-right">Done</div>
          </div>

          {ex.sets.map((s, setIdx) => {
            const badge = SET_TYPE_BADGE[s.setType || "working"];
            const isHoldingThis =
              holdTarget?.exIdx === exIdx && holdTarget?.setIdx === setIdx;
            const displayW = kgToDisplay(s.weightKg, weightUnit);

            return (
              <div
                key={`${s.setNumber}-${setIdx}`}
                className={`grid grid-cols-12 gap-1.5 items-center rounded-xl p-1.5 border transition ${
                  s.completed
                    ? "bg-lime-400/10 border-lime-400/30"
                    : "bg-zinc-900/70 border-zinc-800"
                }`}
              >
                <div className="col-span-2 flex items-center gap-1 pl-0.5">
                  <button
                    type="button"
                    onClick={() => cycleSetType(exIdx, setIdx)}
                    className={`px-1.5 py-1 rounded-md text-[11px] font-black ${badge.cls}`}
                    title="Tap to cycle set type: Working, Warmup, Dropset, AMRAP"
                  >
                    {s.setType === "working" ? `#${s.setNumber}` : badge.label}
                  </button>
                  {ex.sets.length > 1 && (
                    <button
                      type="button"
                      onClick={() => removeSet(exIdx, setIdx)}
                      className="text-zinc-600 hover:text-rose-400 p-0.5"
                      title="Remove set"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  )}
                </div>

                {ex.metricType === "weight_reps" && (
                  <>
                    <div className="col-span-3">
                      <input
                        type="number"
                        step="0.5"
                        inputMode="decimal"
                        value={displayW}
                        onChange={(e) =>
                          updateSet(exIdx, setIdx, {
                            weightKg: displayToKg(Number(e.target.value), weightUnit),
                          })
                        }
                        className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-1.5 py-1.5 text-sm font-bold text-center"
                      />
                    </div>
                    <div className="col-span-3">
                      <input
                        type="number"
                        inputMode="numeric"
                        value={s.reps}
                        onChange={(e) =>
                          updateSet(exIdx, setIdx, {
                            reps: Number(e.target.value),
                          })
                        }
                        className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-1.5 py-1.5 text-sm font-bold text-center"
                      />
                    </div>
                    <div className="col-span-2">
                      <select
                        value={s.rpe ?? ""}
                        onChange={(e) =>
                          updateSet(exIdx, setIdx, {
                            rpe: e.target.value ? Number(e.target.value) : undefined,
                          })
                        }
                        className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-1 py-1.5 text-xs font-bold text-center"
                      >
                        <option value="">—</option>
                        {[6, 7, 8, 9, 10].map((v) => (
                          <option key={v} value={v}>
                            {v}
                          </option>
                        ))}
                      </select>
                    </div>
                  </>
                )}

                {ex.metricType === "reps" && (
                  <>
                    <div className="col-span-5">
                      <input
                        type="number"
                        inputMode="numeric"
                        value={s.reps}
                        onChange={(e) =>
                          updateSet(exIdx, setIdx, {
                            reps: Number(e.target.value),
                          })
                        }
                        className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-2 py-1.5 text-sm font-bold text-center"
                      />
                    </div>
                    <div className="col-span-3">
                      <select
                        value={s.rpe ?? ""}
                        onChange={(e) =>
                          updateSet(exIdx, setIdx, {
                            rpe: e.target.value ? Number(e.target.value) : undefined,
                          })
                        }
                        className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-1 py-1.5 text-xs font-bold text-center"
                      >
                        <option value="">RPE —</option>
                        {[6, 7, 8, 9, 10].map((v) => (
                          <option key={v} value={v}>
                            RPE {v}
                          </option>
                        ))}
                      </select>
                    </div>
                  </>
                )}

                {ex.metricType === "seconds" && (
                  <>
                    <div className="col-span-4">
                      <input
                        type="number"
                        inputMode="numeric"
                        value={s.durationSec ?? 30}
                        onChange={(e) =>
                          updateSet(exIdx, setIdx, {
                            durationSec: Number(e.target.value),
                          })
                        }
                        className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-2 py-1.5 text-sm font-bold text-center"
                      />
                    </div>
                    <div className="col-span-4 flex justify-center">
                      <button
                        type="button"
                        onClick={() => toggleHoldStopwatch(exIdx, setIdx, Date.now())}
                        className={`w-full py-1.5 px-2 rounded-lg text-xs font-bold flex items-center justify-center gap-1 transition ${
                          isHoldingThis
                            ? "bg-[#FF4D2D] text-white animate-pulse"
                            : "bg-zinc-950 border border-zinc-800 text-zinc-300 hover:border-zinc-600"
                        }`}
                      >
                        {isHoldingThis ? (
                          <>
                            <Square className="w-3 h-3 fill-current" />
                            {holdElapsed}s
                          </>
                        ) : (
                          <>
                            <Play className="w-3 h-3 fill-current" />
                            Start
                          </>
                        )}
                      </button>
                    </div>
                  </>
                )}

                {ex.metricType === "distance" && (
                  <>
                    <div className="col-span-4">
                      <input
                        type="number"
                        step="0.5"
                        inputMode="decimal"
                        value={displayW}
                        onChange={(e) =>
                          updateSet(exIdx, setIdx, {
                            weightKg: displayToKg(Number(e.target.value), weightUnit),
                          })
                        }
                        className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-2 py-1.5 text-sm font-bold text-center"
                      />
                    </div>
                    <div className="col-span-4">
                      <input
                        type="number"
                        inputMode="numeric"
                        value={s.distanceM ?? 25}
                        onChange={(e) =>
                          updateSet(exIdx, setIdx, {
                            distanceM: Number(e.target.value),
                          })
                        }
                        className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-2 py-1.5 text-sm font-bold text-center"
                      />
                    </div>
                  </>
                )}

                <div className="col-span-2 flex justify-end">
                  <button
                    type="button"
                    onClick={() =>
                      updateSet(exIdx, setIdx, { completed: !s.completed }, Date.now())
                    }
                    className={`h-9 w-9 rounded-lg flex items-center justify-center transition ${
                      s.completed
                        ? "bg-lime-400 text-zinc-950"
                        : "bg-zinc-800 text-zinc-400 hover:text-white"
                    }`}
                  >
                    <Check className="w-4 h-4 stroke-[3]" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  const hasBlueprintSuperset =
    isTransform8 && phase.hasSupersetLastTwo && exercisesState.length >= 6;
  const regularExercises = hasBlueprintSuperset
    ? exercisesState.slice(0, 4)
    : exercisesState;
  const supersetExercises = hasBlueprintSuperset
    ? exercisesState.slice(4)
    : [];

  return (
    <div className="space-y-5 pb-28">
      {/* Guest / Offline Status Banner */}
      {!firebaseUser && (
        <div className="rounded-2xl border border-[#FF4D2D]/40 bg-[#FF4D2D]/10 p-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs text-zinc-200">
            <span className="font-black text-[#FF4D2D]">Guest Tryout Mode</span> — Your
            sets auto-save locally on this device. Sign in anytime to sync cloud PRs &amp;
            analytics.
          </div>
          <button
            type="button"
            onClick={loginWithGoogle}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#FF4D2D] text-white text-xs font-bold shrink-0"
          >
            <LogIn className="w-3.5 h-3.5" />
            Sign In to Sync
          </button>
        </div>
      )}

      {/* Header Controls */}
      <div className="rounded-2xl border border-zinc-800 bg-[#131318] p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-[#FF4D2D]">
              {dayTemplate.code} · {phase.code} {phase.name}
            </span>
            <h1 className="text-xl font-black">{dayTemplate.title}</h1>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={toggleWakeLock}
              className={`flex items-center gap-1 px-2.5 py-1.5 rounded-xl border text-xs font-bold transition ${
                wakeLockActive
                  ? "border-lime-400/50 bg-lime-400/15 text-lime-300"
                  : "border-zinc-700 bg-zinc-900 text-zinc-400 hover:text-white"
              }`}
              title="Keep phone screen awake during your workout"
            >
              <Sun className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">
                {wakeLockActive ? "Screen Awake" : "Keep Awake"}
              </span>
            </button>

            <select
              value={week}
              onChange={(e) => setWeek(Number(e.target.value))}
              className="bg-zinc-900 border border-zinc-700 rounded-xl px-2.5 py-1.5 text-xs font-bold"
            >
              {Array.from({ length: totalWeeks }, (_, i) => i + 1).map((w) => (
                <option key={w} value={w}>
                  Week {w}
                </option>
              ))}
            </select>

            <div className="flex rounded-xl border border-zinc-700 bg-zinc-900 p-0.5 text-xs font-bold">
              <button
                type="button"
                onClick={() => toggleModeForAll("home")}
                className={`flex items-center gap-1 px-2.5 py-1 rounded-lg transition ${
                  sessionMode === "home"
                    ? "bg-lime-400/20 text-lime-300"
                    : "text-zinc-400"
                }`}
              >
                <HomeIcon className="w-3.5 h-3.5" />
                Home
              </button>
              <button
                type="button"
                onClick={() => toggleModeForAll("gym")}
                className={`flex items-center gap-1 px-2.5 py-1 rounded-lg transition ${
                  sessionMode === "gym"
                    ? "bg-[#FF4D2D]/20 text-[#FF4D2D]"
                    : "text-zinc-400"
                }`}
              >
                <Building2 className="w-3.5 h-3.5" />
                Gym
              </button>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex flex-wrap gap-2">
            <span className="px-2.5 py-1 rounded-lg bg-zinc-900 border border-zinc-800 font-semibold">
              {targetSets} Sets × {phase.reps} Reps
            </span>
            <span className="px-2.5 py-1 rounded-lg bg-zinc-900 border border-zinc-800 font-semibold">
              Rest: {phase.restLabel}
            </span>
            <span className="px-2.5 py-1 rounded-lg bg-[#FF4D2D]/15 border border-[#FF4D2D]/30 text-[#FF4D2D] font-bold">
              RPE {phase.rpe}
            </span>
          </div>

          {draftSavedAt && (
            <span className="text-[11px] text-zinc-500">
              Draft auto-saved · {draftSavedAt}
            </span>
          )}
        </div>
      </div>

      {/* Warm-Up Accordion + Guided Timer */}
      <div className="rounded-2xl border border-zinc-800 bg-[#131318] overflow-hidden">
        <button
          type="button"
          onClick={() => setWarmupOpen(!warmupOpen)}
          className="w-full px-4 py-3 flex items-center justify-between text-left"
        >
          <span className="font-bold text-sm">5-Minute Warm-Up</span>
          {warmupOpen ? (
            <ChevronUp className="w-4 h-4 text-zinc-400" />
          ) : (
            <ChevronDown className="w-4 h-4 text-zinc-400" />
          )}
        </button>
        {warmupOpen && (
          <div className="px-4 pb-4 space-y-3 border-t border-zinc-800/80 pt-3">
            <GuidedRoutineTimer
              title="Warm-Up"
              items={warmup}
              doneMap={warmupDone}
              onMarkDone={(id, val) => {
                const next = { ...warmupDone, [id]: val };
                setWarmupDone(next);
                persistDraft(exercisesState, next, cooldownDone);
              }}
              onBeep={() => playBeep(840, 0.18)}
            />
            <div className="space-y-1.5">
              {warmup.map((item) => (
                <label
                  key={item.id}
                  className="flex items-center justify-between gap-2 text-xs py-1 cursor-pointer"
                >
                  <div className="flex items-center gap-2.5">
                    <input
                      type="checkbox"
                      checked={Boolean(warmupDone[item.id])}
                      onChange={(e) => {
                        const next = { ...warmupDone, [item.id]: e.target.checked };
                        setWarmupDone(next);
                        persistDraft(exercisesState, next, cooldownDone);
                      }}
                      className="w-4 h-4 accent-[#FF4D2D] rounded"
                    />
                    <span className={warmupDone[item.id] ? "line-through text-zinc-500" : ""}>
                      {item.order}. {item.name}
                    </span>
                  </div>
                  <span className="text-zinc-400">{item.durationOrReps}</span>
                </label>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Regular Exercises */}
      <div className="space-y-4">
        {regularExercises.map((ex, idx) => renderExerciseCard(ex, idx))}
      </div>

      {/* True Linked Superset Group (Phases 2-4) */}
      {supersetExercises.length > 0 && (
        <section className="rounded-2xl border-2 border-[#FF4D2D]/50 bg-[#FF4D2D]/5 p-3 sm:p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 px-1">
            <div>
              <span className="px-2 py-0.5 rounded-md bg-[#FF4D2D] text-white text-[10px] font-black uppercase">
                Linked Superset · 5A ↔ 5B
              </span>
              <p className="text-xs text-zinc-300 mt-1">
                Alternate 1 set of 5A immediately into 1 set of 5B — rest timer fires after 5B.
              </p>
            </div>
          </div>
          <div className="space-y-3">
            {supersetExercises.map((ex, offset) => renderExerciseCard(ex, 4 + offset))}
          </div>
        </section>
      )}

      {/* Cool-Down Accordion + Guided Timer */}
      <div className="rounded-2xl border border-zinc-800 bg-[#131318] overflow-hidden">
        <button
          type="button"
          onClick={() => setCooldownOpen(!cooldownOpen)}
          className="w-full px-4 py-3 flex items-center justify-between text-left"
        >
          <span className="font-bold text-sm">Cool-Down &amp; Stretch</span>
          {cooldownOpen ? (
            <ChevronUp className="w-4 h-4 text-zinc-400" />
          ) : (
            <ChevronDown className="w-4 h-4 text-zinc-400" />
          )}
        </button>
        {cooldownOpen && (
          <div className="px-4 pb-4 space-y-3 border-t border-zinc-800/80 pt-3">
            <GuidedRoutineTimer
              title="Cool-Down"
              items={cooldown}
              doneMap={cooldownDone}
              onMarkDone={(id, val) => {
                const next = { ...cooldownDone, [id]: val };
                setCooldownDone(next);
                persistDraft(exercisesState, warmupDone, next);
              }}
              onBeep={() => playBeep(720, 0.2)}
            />
            <div className="space-y-1.5">
              {cooldown.map((item) => (
                <label
                  key={item.id}
                  className="flex items-center justify-between gap-2 text-xs py-1 cursor-pointer"
                >
                  <div className="flex items-center gap-2.5">
                    <input
                      type="checkbox"
                      checked={Boolean(cooldownDone[item.id])}
                      onChange={(e) => {
                        const next = { ...cooldownDone, [item.id]: e.target.checked };
                        setCooldownDone(next);
                        persistDraft(exercisesState, warmupDone, next);
                      }}
                      className="w-4 h-4 accent-lime-400 rounded"
                    />
                    <span className={cooldownDone[item.id] ? "line-through text-zinc-500" : ""}>
                      {item.order}. {item.name}
                    </span>
                  </div>
                  <span className="text-zinc-400">{item.durationOrReps}</span>
                </label>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Session RPE & Finish */}
      <div className="rounded-2xl border border-zinc-800 bg-[#131318] p-4 space-y-4">
        <div>
          <label className="block text-xs font-bold text-zinc-300 mb-2">
            Session RPE ({sessionRpe}/10)
          </label>
          <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
            {RPE_SCALE.map((r) => (
              <button
                key={r.value}
                type="button"
                onClick={() => {
                  setSessionRpe(r.value);
                  persistDraft(exercisesState, warmupDone, cooldownDone, r.value, notes);
                }}
                className={`rounded-xl p-2 text-center border text-xs transition ${
                  sessionRpe === r.value
                    ? "border-[#FF4D2D] bg-[#FF4D2D]/20 text-white font-bold"
                    : "border-zinc-800 bg-zinc-900 text-zinc-400"
                }`}
              >
                <div className="text-sm font-black">{r.value}</div>
                <div className="text-[10px] truncate">{r.label}</div>
              </button>
            ))}
          </div>
        </div>

        <textarea
          value={notes}
          onChange={(e) => {
            setNotes(e.target.value);
            persistDraft(
              exercisesState,
              warmupDone,
              cooldownDone,
              sessionRpe,
              e.target.value
            );
          }}
          placeholder="Session notes (energy, form cues, pain/swap notes)..."
          rows={2}
          className="w-full rounded-xl bg-zinc-900 border border-zinc-800 p-3 text-xs text-white"
        />

        {savedMsg && (
          <div className="rounded-xl bg-lime-400/15 border border-lime-400/30 p-3 text-xs font-bold text-lime-300 flex items-center gap-2">
            {isOnline ? (
              <Sparkles className="w-4 h-4 shrink-0" />
            ) : (
              <CloudOff className="w-4 h-4 shrink-0" />
            )}
            <span>{savedMsg}</span>
          </div>
        )}

        <button
          type="button"
          onClick={handleSaveSession}
          disabled={saving}
          className="w-full py-3.5 rounded-xl bg-[#FF4D2D] hover:bg-[#ff6245] disabled:opacity-50 text-white font-black text-sm flex items-center justify-center gap-2 shadow-lg shadow-[#FF4D2D]/25 transition"
        >
          <Save className="w-4 h-4" />
          {saving
            ? "Saving..."
            : !firebaseUser
            ? "Finish & Save Locally (Guest)"
            : !isOnline
            ? "Save Offline (Auto-Sync Later)"
            : "Complete & Save Session"}
        </button>
      </div>

      {/* Floating Timestamp-Accurate Rest Timer Bar */}
      {restEndMs !== null && (
        <div className="fixed bottom-20 md:bottom-5 inset-x-4 max-w-md mx-auto z-50 rounded-2xl border border-[#FF4D2D] bg-[#16161C]/95 backdrop-blur-md p-3.5 shadow-2xl flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Clock className="w-5 h-5 text-[#FF4D2D] animate-pulse" />
            <div>
              <div className="text-[11px] text-zinc-400 font-semibold">
                Rest Timer
              </div>
              <div className="text-xl font-black font-mono">
                {Math.floor(restRemaining / 60)}:
                {String(restRemaining % 60).padStart(2, "0")}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() =>
                setRestEndMs((prev) =>
                  prev ? Math.max(Date.now() + 5000, prev - 15000) : null
                )
              }
              className="px-2.5 py-1.5 rounded-lg bg-zinc-800 text-xs font-bold"
            >
              -15s
            </button>
            <button
              type="button"
              onClick={() =>
                setRestEndMs((prev) => (prev ? prev + 15000 : null))
              }
              className="px-2.5 py-1.5 rounded-lg bg-zinc-800 text-xs font-bold"
            >
              +15s
            </button>
            <button
              type="button"
              onClick={() => {
                setRestEndMs(null);
                setRestRemaining(0);
              }}
              className="px-3 py-1.5 rounded-lg bg-[#FF4D2D] text-white text-xs font-bold flex items-center gap-1"
            >
              <SkipForward className="w-3.5 h-3.5" />
              Skip
            </button>
          </div>
        </div>
      )}

      {/* Smart Swap Modal */}
      {swapTargetIdx !== null && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-end sm:items-center justify-center p-4">
          <div className="w-full max-w-xl rounded-2xl border border-zinc-800 bg-[#131318] p-4 max-h-[85vh] flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="font-black text-sm">Smart Exercise Swap</h3>
                <p className="text-[11px] text-zinc-400">
                  Ranked for your equipment ({trainingPrefs.equipmentAccess.length} items),{" "}
                  <span className="capitalize">{trainingPrefs.experienceLevel}</span> stage
                  {trainingPrefs.excludedJoints.length > 0
                    ? ` & ${trainingPrefs.excludedJoints.join("/")} protection`
                    : ""}
                  .
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSwapTargetIdx(null)}
                className="p-1 rounded-lg hover:bg-zinc-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex rounded-xl border border-zinc-800 bg-zinc-900 p-0.5 text-xs font-bold">
                <button
                  type="button"
                  onClick={() => setSwapMode("smart")}
                  className={`px-3 py-1 rounded-lg transition ${
                    swapMode === "smart"
                      ? "bg-[#FF4D2D] text-white"
                      : "text-zinc-400"
                  }`}
                >
                  Smart Match
                </button>
                <button
                  type="button"
                  onClick={() => setSwapMode("library")}
                  className={`px-3 py-1 rounded-lg transition ${
                    swapMode === "library"
                      ? "bg-[#FF4D2D] text-white"
                      : "text-zinc-400"
                  }`}
                >
                  All Library
                </button>
              </div>

              {trainingPrefs.excludedJoints.length > 0 && (
                <label className="flex items-center gap-1.5 text-xs text-zinc-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={jointSafeOnly}
                    onChange={(e) => setJointSafeOnly(e.target.checked)}
                    className="accent-lime-400"
                  />
                  <ShieldCheck className="w-3.5 h-3.5 text-lime-400" />
                  <span>Joint-Safe Only</span>
                </label>
              )}
            </div>

            <div className="relative">
              <Search className="w-4 h-4 text-zinc-500 absolute left-3 top-2.5" />
              <input
                type="text"
                value={swapQuery}
                onChange={(e) => setSwapQuery(e.target.value)}
                placeholder="Refine swap (e.g. Goblet, Cable, Machine)..."
                className="w-full pl-9 pr-3 py-2 rounded-xl bg-zinc-900 border border-zinc-800 text-xs"
              />
            </div>

            <div className="overflow-y-auto grid grid-cols-2 gap-2.5 pr-1">
              {swapAssets.map((a) => (
                <button
                  key={a._id}
                  type="button"
                  onClick={() => {
                    const next = exercisesState.map((ex, idx) =>
                      idx === swapTargetIdx
                        ? {
                            ...ex,
                            exerciseName: a.name,
                            assetUrl: a.url,
                            metricType: a.metricType || ex.metricType,
                          }
                        : ex
                    );
                    updateExerciseList(next);
                    setSwapTargetIdx(null);
                  }}
                  className="text-left rounded-xl border border-zinc-800 bg-zinc-900/80 hover:border-[#FF4D2D] p-2 space-y-1.5 transition"
                >
                  <MediaPreview
                    url={a.url}
                    alt={a.name}
                    mode="poster-hover"
                    className="w-full h-24"
                  />
                  <div className="text-xs font-bold line-clamp-1">{a.name}</div>
                  <div className="text-[10px] text-zinc-400 truncate">
                    {a.primaryMuscle || a.bodyPart}
                    {a.equipment?.[0] ? ` · ${a.equipment[0]}` : ""}
                  </div>
                  {a.matchReasons && a.matchReasons.length > 0 && (
                    <div className="flex flex-wrap gap-1 pt-0.5">
                      {a.matchReasons.map((r) => (
                        <span
                          key={r}
                          className="px-1.5 py-0.5 rounded bg-lime-400/15 text-lime-300 text-[9px] font-semibold"
                        >
                          {r}
                        </span>
                      ))}
                    </div>
                  )}
                  {a.jointCaution && (
                    <div className="text-[9px] font-bold text-amber-300">
                      {a.jointCaution}
                    </div>
                  )}
                </button>
              ))}
              {swapAssets.length === 0 && (
                <div className="col-span-2 py-8 text-center text-xs text-zinc-500">
                  No matching swaps found. Try switching to All Library or clearing search.
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {calcTarget && (
        <PlateCalculatorModal
          open
          onClose={() => setCalcTarget(null)}
          initialWeightKg={calcTarget.weightKg}
          initialReps={calcTarget.reps}
          unit={weightUnit}
          exerciseName={calcTarget.name}
        />
      )}

      <ExerciseModal
        open={Boolean(fullscreenEx)}
        onClose={() => setFullscreenEx(null)}
        name={fullscreenEx?.name || ""}
        url={fullscreenEx?.url}
        bodyPart={fullscreenEx?.bodyPart}
        subtitle={`${targetSets} Sets × ${phase.reps} Reps · RPE ${phase.rpe}`}
      />
    </div>
  );
}

export default function WorkoutPlayerPage() {
  return (
    <Suspense
      fallback={
        <div className="py-12 text-center text-zinc-400 text-sm">
          Loading workout...
        </div>
      }
    >
      <WorkoutPlayerInner />
    </Suspense>
  );
}
