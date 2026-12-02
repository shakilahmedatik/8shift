"use client";

import React, { Suspense, useEffect, useState, useMemo, useRef, useCallback } from "react";
import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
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
  Award,
  CheckCircle2,
  Flame,
  Minus,
  Copy,
  Layers,
  RotateCcw,
  Download,
  Share2,
  BookOpen,
} from "lucide-react";
import { useApp, ProgramExerciseDTO, ProgramTemplateDTO } from "@/context/AppContext";
import { getPhaseForWeek, RPE_SCALE } from "@/lib/program-data";
import {
  BLUEPRINT_PROGRESSION_RULES,
  BLUEPRINT_RPE_SCALE,
} from "@/lib/blueprint-content";
import { MediaPreview } from "@/components/MediaPreview";
import {
  ExerciseModal,
  ModalProgressionOption,
  ModalVariantOption,
} from "@/components/ExerciseModal";
import { PlateCalculatorModal } from "@/components/PlateCalculatorModal";
import { GuidedRoutineTimer } from "@/components/GuidedRoutineTimer";
import { IntervalTimerDock } from "@/components/IntervalTimerDock";
import {
  ShareSummaryCardModal,
  type ShareCardPayload,
} from "@/components/ShareSummaryCard";
import {
  cacheUrlsOffline,
  clearDraft,
  enqueueSessionSync,
  getGuestSessions,
  loadDraft,
  loadOnDemandProgram,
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
  getExerciseHistorySeries,
  type AnalyticsSessionInput,
} from "@/lib/analytics";
import {
  displayToKg,
  estimateOneRepMax,
  formatPlateBreakdownHint,
  isPlateLoadedExercise,
  kgToDisplay,
} from "@/lib/units";
import { matchesUserEquipment } from "@/lib/smart-swap";
import {
  computeSessionProgressions,
  type LastExerciseSnapshot,
} from "@/lib/progression";

interface AssetOption {
  _id: string;
  name: string;
  bodyPart: string;
  format: "gif" | "mp4" | "jpg" | "png";
  url: string;
  primaryMuscle?: string;
  secondaryMuscles?: string[];
  movementPattern?: string;
  equipment?: string[];
  difficulty?: string;
  jointStress?: string[];
  formCues?: string[];
  metricType?: MetricType;
  matchReasons?: string[];
  jointCaution?: string;
  equipmentMatch?: boolean;
  variantCount?: number;
  variants?: ModalVariantOption[];
}

interface ProgressionBundle {
  easier: ModalProgressionOption[];
  harder: ModalProgressionOption[];
  lateral: ModalProgressionOption[];
}

type PlayerStageMode = "guided" | "standard" | "pro";

function rpeToRirLabel(rpe?: number | string): string {
  const num = Number(rpe);
  if (!Number.isFinite(num) || num <= 0) return "";
  const rir = Math.max(0, Math.round(10 - num));
  return `${rir} RIR`;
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
    if (!programKey) return;
    let active = true;
    if (programKey === "ondemand") {
      Promise.resolve().then(() => {
        const localProgram = loadOnDemandProgram<ProgramTemplateDTO>();
        if (active && localProgram) setOverrideProgram(localProgram);
      });
      return () => {
        active = false;
      };
    }
    if (activeProgram?.key === programKey) return;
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
    programKey === "ondemand"
      ? overrideProgram
      : activeProgram?.key === programKey
      ? activeProgram
      : overrideProgram || activeProgram;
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
  const [sessionHydratedKey, setSessionHydratedKey] = useState<string>("");
  const [adaptingAuto, setAdaptingAuto] = useState(false);
  const [offlineCachedMsg, setOfflineCachedMsg] = useState<string | null>(null);
  const [allSessions, setAllSessions] = useState<AnalyticsSessionInput[]>([]);
  const [appliedProgression, setAppliedProgression] = useState<Record<string, boolean>>({});
  const [workoutSharePayload, setWorkoutSharePayload] = useState<ShareCardPayload | null>(
    null
  );
  const [showShareModal, setShowShareModal] = useState(false);
  const draftOrSavedLoadedRef = useRef<Record<string, boolean>>({});
  const autoAdaptAttemptedRef = useRef<Record<string, boolean>>({});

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

  // Modals & Asset Coaching Metadata
  const [stageModeOverride, setStageModeOverride] = useState<PlayerStageMode | null>(null);
  const defaultStageMode: PlayerStageMode =
    trainingPrefs.experienceLevel === "beginner"
      ? "guided"
      : trainingPrefs.experienceLevel === "advanced"
      ? "pro"
      : "standard";
  const stageMode = stageModeOverride ?? defaultStageMode;

  const [assetMetaByKey, setAssetMetaByKey] = useState<Record<string, AssetOption>>({});
  const [swapTargetIdx, setSwapTargetIdx] = useState<number | null>(null);
  const [swapMode, setSwapMode] = useState<"smart" | "progressions" | "library">("smart");
  const [jointSafeOnly, setJointSafeOnly] = useState(true);
  const [swapQuery, setSwapQuery] = useState("");
  const [swapAssets, setSwapAssets] = useState<AssetOption[]>([]);
  const [swapProgressions, setSwapProgressions] = useState<ProgressionBundle>({
    easier: [],
    harder: [],
    lateral: [],
  });
  const [calcTarget, setCalcTarget] = useState<{
    name: string;
    weightKg: number;
    reps: number;
  } | null>(null);
  const [fullscreenEx, setFullscreenEx] = useState<{
    exIdx: number;
    name: string;
    url?: string;
    bodyPart?: string;
  } | null>(null);
  const [showRpeGuide, setShowRpeGuide] = useState(false);

  useEffect(() => {
    if (!showRpeGuide) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setShowRpeGuide(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [showRpeGuide]);
  const [modalProgressions, setModalProgressions] = useState<ProgressionBundle>({
    easier: [],
    harder: [],
    lateral: [],
  });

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

  // Batch hydrate asset metadata (formCues, muscles, variants, jointStress)
  const assetLookupKey = useMemo(
    () =>
      exercisesState
        .map((e) => `${e.exerciseName}::${e.assetUrl || ""}`)
        .join("|"),
    [exercisesState]
  );

  useEffect(() => {
    if (!assetLookupKey) return;
    let active = true;
    const names = Array.from(
      new Set(exercisesState.map((e) => e.exerciseName).filter(Boolean))
    );
    const urls = Array.from(
      new Set(exercisesState.map((e) => e.assetUrl).filter((u): u is string => Boolean(u)))
    );
    if (names.length === 0 && urls.length === 0) return;

    const p = new URLSearchParams();
    if (names.length > 0) p.set("names", names.join("||"));
    if (urls.length > 0) p.set("urls", urls.join("||"));

    fetch(`/api/assets?${p.toString()}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!active || !Array.isArray(d?.assets)) return;
        const map: Record<string, AssetOption> = {};
        for (const a of d.assets as AssetOption[]) {
          if (a.url) map[a.url] = a;
          if (a.name) map[a.name.toLowerCase()] = a;
          for (const v of a.variants || []) {
            if (v.url) map[v.url] = a;
          }
        }
        setAssetMetaByKey(map);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [assetLookupKey]);

  const getExerciseMeta = useCallback(
    (ex: OfflineExerciseEntry): AssetOption | undefined =>
      (ex.assetUrl ? assetMetaByKey[ex.assetUrl] : undefined) ||
      assetMetaByKey[ex.exerciseName.toLowerCase()],
    [assetMetaByKey]
  );

  const getAdaptReason = useCallback(
    (ex: OfflineExerciseEntry, exIdx: number): string | null => {
      if (ex.autoAdaptedFrom) return null;
      const def = dayTemplate?.exercises[exIdx];
      const meta = getExerciseMeta(ex);
      const excluded = trainingPrefs.excludedJoints.map((j) => j.toLowerCase());
      const jointStress = def?.jointStress?.length
        ? def.jointStress
        : meta?.jointStress || [];
      const jointConflicts = jointStress.filter((j) =>
        excluded.includes(j.toLowerCase())
      );
      if (jointConflicts.length > 0) {
        return `${jointConflicts[0]} protection`;
      }
      if (
        trainingPrefs.equipmentAccess.length > 0 &&
        meta?.equipment &&
        meta.equipment.length > 0 &&
        !matchesUserEquipment(meta.equipment, trainingPrefs.equipmentAccess)
      ) {
        return "Matches your gear";
      }
      return null;
    },
    [
      dayTemplate?.exercises,
      getExerciseMeta,
      trainingPrefs.equipmentAccess,
      trainingPrefs.excludedJoints,
    ]
  );

  const conflictIndices = useMemo(
    () =>
      exercisesState
        .map((ex, idx) => ({ idx, reason: getAdaptReason(ex, idx) }))
        .filter((x): x is { idx: number; reason: string } => Boolean(x.reason)),
    [exercisesState, getAdaptReason]
  );

  // Compute dynamic superset groups (honors explicit def.supersetGroup, or TRANSFORM8 5A/5B fallback)
  const supersetMeta = useMemo(() => {
    const groups = new Map<string, number[]>();
    const defs = dayTemplate?.exercises || [];
    const hasExplicit = defs.some((d) => Boolean(d.supersetGroup));

    exercisesState.forEach((_, idx) => {
      const explicit = defs[idx]?.supersetGroup;
      const gKey = hasExplicit
        ? explicit || ""
        : isTransform8 && phase.hasSupersetLastTwo && exercisesState.length >= 6 && idx >= 4
        ? "5"
        : "";
      if (gKey) {
        const list = groups.get(gKey) || [];
        list.push(idx);
        groups.set(gKey, list);
      }
    });

    const byIndex = new Map<number, { groupKey: string; label: string; isLast: boolean }>();
    for (const [gKey, indices] of groups.entries()) {
      indices.forEach((exIdx, pos) => {
        const letter = String.fromCharCode(65 + pos);
        byIndex.set(exIdx, {
          groupKey: gKey,
          label: `${gKey}${letter}`,
          isLast: pos === indices.length - 1,
        });
      });
    }
    return { groups, byIndex };
  }, [dayTemplate?.exercises, exercisesState, isTransform8, phase.hasSupersetLastTwo]);

  // Hydrate from local draft first, then server session/history
  useEffect(() => {
    if (!dayTemplate) return;
    let active = true;

    const local = loadDraft(draftKey);
    if (local && local.exercises?.length) {
      draftOrSavedLoadedRef.current[draftKey] = true;
      const upgradedExercises = local.exercises.map((item, idx) => {
        const def = dayTemplate.exercises[idx];
        if (
          def &&
          item.exerciseName === "Bodyweight Squat" &&
          item.assetUrl?.includes("squat-3-gif") &&
          def.homeAssetUrl
        ) {
          return { ...item, assetUrl: def.homeAssetUrl };
        }
        return item;
      });
      Promise.resolve().then(() => {
        if (!active) return;
        setExercisesOverride(upgradedExercises);
        setWarmupDone(local.warmupDone || {});
        setCooldownDone(local.cooldownDone || {});
        setSessionRpe(local.sessionRpe || 7);
        setNotes(local.notes || "");
        setSessionHydratedKey(draftKey);
      });
    }

    if (!firebaseUser || programKey === "ondemand") {
      Promise.resolve().then(() => {
        if (!active) return;
        const guestList = getGuestSessions();
        setAllSessions(guestList);
        setLastByExercise(computeSessionProgressions(guestList).lastByExercise);
        if (!(local && local.exercises?.length)) {
          setSessionHydratedKey(draftKey);
        }
      });
      return () => {
        active = false;
      };
    }

    authFetch("/api/sessions")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!active || !data) return;
        if (Array.isArray(data.sessions)) {
          setAllSessions(data.sessions);
        }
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
          draftOrSavedLoadedRef.current[draftKey] = true;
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
      .catch(() => {})
      .finally(() => {
        if (active) setSessionHydratedKey(draftKey);
      });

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

  const adaptExercisesForProfile = useCallback(
    async (persistToDraft = true) => {
      if (!dayTemplate || conflictIndices.length === 0) return;
      setAdaptingAuto(true);
      try {
        const usedNames = new Set(
          exercisesState.map((e) => e.exerciseName.toLowerCase())
        );
        const next = [...exercisesState];
        let changed = 0;

        for (const { idx, reason } of conflictIndices) {
          const ex = next[idx];
          const def = dayTemplate.exercises[idx];
          const meta = getExerciseMeta(ex);
          const bp = def?.bodyPart || meta?.bodyPart || "";
          const p = new URLSearchParams({
            stage: trainingPrefs.experienceLevel,
            mode: sessionMode,
            jointSafeOnly: "true",
          });
          if (bp) p.set("bodyPart", bp);
          if (meta?.movementPattern || def?.movementPattern) {
            p.set("movementPattern", meta?.movementPattern || def?.movementPattern || "");
          }
          if (meta?.primaryMuscle) p.set("primaryMuscle", meta.primaryMuscle);
          if (trainingPrefs.equipmentAccess.length > 0) {
            p.set("equipment", trainingPrefs.equipmentAccess.join(","));
          }
          if (trainingPrefs.excludedJoints.length > 0) {
            p.set("excludeJoints", trainingPrefs.excludedJoints.join(","));
          }

          const res = await fetch(`/api/assets/smart-swap?${p.toString()}`);
          if (!res.ok) continue;
          const data = await res.json();
          const candidate: AssetOption | undefined = (data.swaps || []).find(
            (c: AssetOption) =>
              !usedNames.has(c.name.toLowerCase()) && c.equipmentMatch !== false
          );
          if (!candidate) continue;

          usedNames.add(candidate.name.toLowerCase());
          const nextMetric = candidate.metricType || ex.metricType;
          next[idx] = {
            ...ex,
            exerciseName: candidate.name,
            assetUrl: candidate.url,
            metricType: nextMetric,
            autoAdaptedFrom: {
              exerciseName: ex.exerciseName,
              assetUrl: ex.assetUrl,
              reason,
            },
          };
          changed += 1;
        }

        if (changed > 0) {
          setExercisesOverride(next);
          if (persistToDraft) persistDraft(next);
        }
      } catch {
        // leave unchanged on offline/network miss
      } finally {
        setAdaptingAuto(false);
      }
    },
    [
      conflictIndices,
      dayTemplate,
      exercisesState,
      getExerciseMeta,
      persistDraft,
      sessionMode,
      trainingPrefs.equipmentAccess,
      trainingPrefs.excludedJoints,
      trainingPrefs.experienceLevel,
    ]
  );

  // Automatic non-destructive gear/joint adaptation on fresh un-started sessions
  useEffect(() => {
    if (!dayTemplate || !draftKey) return;
    if (sessionHydratedKey !== draftKey) return;
    if (draftOrSavedLoadedRef.current[draftKey]) return;
    if (autoAdaptAttemptedRef.current[draftKey]) return;
    if (conflictIndices.length === 0) return;

    autoAdaptAttemptedRef.current[draftKey] = true;
    Promise.resolve().then(() => adaptExercisesForProfile(false));
  }, [dayTemplate, draftKey, sessionHydratedKey, conflictIndices.length, adaptExercisesForProfile]);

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

  // Load smart swaps, progressions, or library assets for swap modal
  useEffect(() => {
    if (swapTargetIdx === null) return;
    let active = true;
    const exDef = dayTemplate?.exercises[swapTargetIdx];
    const exEntry = exercisesState[swapTargetIdx];
    const exMeta = exEntry ? getExerciseMeta(exEntry) : undefined;
    const bp = exDef?.bodyPart || exMeta?.bodyPart || "";

    if (swapMode === "progressions" && exEntry) {
      const p = new URLSearchParams({
        name: exEntry.exerciseName,
        bodyPart: bp,
      });
      if (exMeta?.movementPattern || exDef?.movementPattern) {
        p.set("movementPattern", exMeta?.movementPattern || exDef?.movementPattern || "");
      }
      if (exMeta?.primaryMuscle) p.set("primaryMuscle", exMeta.primaryMuscle);
      if (exMeta?.difficulty) p.set("difficulty", exMeta.difficulty);
      if (trainingPrefs.equipmentAccess.length > 0) {
        p.set("equipment", trainingPrefs.equipmentAccess.join(","));
      }
      if (jointSafeOnly && trainingPrefs.excludedJoints.length > 0) {
        p.set("excludeJoints", trainingPrefs.excludedJoints.join(","));
      }

      fetch(`/api/assets/progressions?${p.toString()}`)
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          if (active && d) {
            setSwapProgressions({
              easier: d.easier || [],
              harder: d.harder || [],
              lateral: d.lateral || [],
            });
          }
        })
        .catch(() => {});
    } else if (swapMode === "smart") {
      const p = new URLSearchParams();
      if (bp) p.set("bodyPart", bp);
      if (exMeta?.movementPattern || exDef?.movementPattern) {
        p.set("movementPattern", exMeta?.movementPattern || exDef?.movementPattern || "");
      }
      if (exMeta?.primaryMuscle) p.set("primaryMuscle", exMeta.primaryMuscle);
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
      const p = new URLSearchParams({ limit: "24", grouped: "true", clipType: "single" });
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
    exercisesState,
    getExerciseMeta,
    trainingPrefs.equipmentAccess,
    trainingPrefs.excludedJoints,
    trainingPrefs.experienceLevel,
    sessionMode,
  ]);

  // Load progressions for fullscreen exercise modal
  useEffect(() => {
    if (!fullscreenEx) return;
    let active = true;
    const exEntry = exercisesState[fullscreenEx.exIdx];
    const exMeta = exEntry ? getExerciseMeta(exEntry) : undefined;
    const exDef = dayTemplate?.exercises[fullscreenEx.exIdx];

    const p = new URLSearchParams({
      name: fullscreenEx.name,
      bodyPart: fullscreenEx.bodyPart || exMeta?.bodyPart || "",
    });
    if (exMeta?.movementPattern || exDef?.movementPattern) {
      p.set("movementPattern", exMeta?.movementPattern || exDef?.movementPattern || "");
    }
    if (exMeta?.primaryMuscle) p.set("primaryMuscle", exMeta.primaryMuscle);
    if (exMeta?.difficulty) p.set("difficulty", exMeta.difficulty);
    if (trainingPrefs.excludedJoints.length > 0) {
      p.set("excludeJoints", trainingPrefs.excludedJoints.join(","));
    }

    fetch(`/api/assets/progressions?${p.toString()}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (active && d) {
          setModalProgressions({
            easier: d.easier || [],
            harder: d.harder || [],
            lateral: d.lateral || [],
          });
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [
    fullscreenEx,
    exercisesState,
    getExerciseMeta,
    dayTemplate?.exercises,
    trainingPrefs.excludedJoints,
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
        autoAdaptedFrom: undefined,
      };
    });
    setExercisesOverride(next);
    persistDraft(next);
  }

  function updateExerciseList(next: OfflineExerciseEntry[]) {
    setExercisesOverride(next);
    persistDraft(next);
  }

  function revertAutoAdapt(exIdx: number) {
    const ex = exercisesState[exIdx];
    if (!ex?.autoAdaptedFrom) return;
    const next = exercisesState.map((item, i) =>
      i !== exIdx || !item.autoAdaptedFrom
        ? item
        : {
            ...item,
            exerciseName: item.autoAdaptedFrom.exerciseName,
            assetUrl: item.autoAdaptedFrom.assetUrl,
            autoAdaptedFrom: undefined,
          }
    );
    updateExerciseList(next);
  }

  function revertAllAutoAdapted() {
    const next = exercisesState.map((item) =>
      !item.autoAdaptedFrom
        ? item
        : {
            ...item,
            exerciseName: item.autoAdaptedFrom.exerciseName,
            assetUrl: item.autoAdaptedFrom.assetUrl,
            autoAdaptedFrom: undefined,
          }
    );
    updateExerciseList(next);
  }

  async function handleCacheWorkoutOffline() {
    const urls: string[] = [];
    if (programKey && programKey !== "ondemand") {
      urls.push(`/api/program?key=${encodeURIComponent(programKey)}`);
    }
    for (const d of currentProgram?.days || []) {
      for (const e of d.exercises) {
        if (e.homeAssetUrl) urls.push(e.homeAssetUrl);
        if (e.gymAssetUrl) urls.push(e.gymAssetUrl);
      }
    }
    for (const e of exercisesState) {
      if (e.assetUrl) urls.push(e.assetUrl);
    }
    const count = await cacheUrlsOffline(urls);
    setOfflineCachedMsg(
      count > 0
        ? `Cached ${count} track demos & JSON for offline gym use.`
        : "Offline cache ready once Service Worker activates."
    );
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
      const ssInfo = supersetMeta.byIndex.get(exIdx);
      const shouldSkipRest = Boolean(ssInfo && !ssInfo.isLast);
      if (!shouldSkipRest) {
        const customRest = dayTemplate?.exercises[exIdx]?.restSeconds;
        startRest(customRest || phase.restSeconds, nowMs);
      }
    }
  }

  function stepWeight(exIdx: number, setIdx: number, deltaDisplay: number) {
    const curKg = exercisesState[exIdx]?.sets[setIdx]?.weightKg || 0;
    const curDisplay = kgToDisplay(curKg, weightUnit);
    const nextDisplay = Math.max(0, Math.round((curDisplay + deltaDisplay) * 2) / 2);
    updateSet(exIdx, setIdx, { weightKg: displayToKg(nextDisplay, weightUnit) });
  }

  function stepReps(exIdx: number, setIdx: number, delta: number) {
    const cur = exercisesState[exIdx]?.sets[setIdx]?.reps || 0;
    updateSet(exIdx, setIdx, { reps: Math.max(0, cur + delta) });
  }

  function copyPrevSet(exIdx: number, setIdx: number) {
    const ex = exercisesState[exIdx];
    const prevSnap = ex ? lastByExercise[ex.exerciseId]?.sets[setIdx] : undefined;
    if (!prevSnap) return;
    updateSet(exIdx, setIdx, {
      weightKg: prevSnap.weightKg,
      reps: prevSnap.reps,
      ...(typeof prevSnap.durationSec === "number"
        ? { durationSec: prevSnap.durationSec }
        : {}),
      ...(typeof prevSnap.distanceM === "number"
        ? { distanceM: prevSnap.distanceM }
        : {}),
    });
  }

  function fillExerciseFromLast(exIdx: number) {
    const ex = exercisesState[exIdx];
    const prevSets = ex ? lastByExercise[ex.exerciseId]?.sets : undefined;
    if (!ex || !prevSets || prevSets.length === 0) return;

    const next = exercisesState.map((item, i) => {
      if (i !== exIdx) return item;
      let workingCursor = 0;
      return {
        ...item,
        sets: item.sets.map((st) => {
          if (st.completed || st.setType === "warmup") return st;
          const snap =
            prevSets[workingCursor] || prevSets[prevSets.length - 1];
          workingCursor += 1;
          if (!snap) return st;
          return {
            ...st,
            weightKg: snap.weightKg,
            reps: snap.reps,
            ...(typeof snap.durationSec === "number"
              ? { durationSec: snap.durationSec }
              : {}),
            ...(typeof snap.distanceM === "number"
              ? { distanceM: snap.distanceM }
              : {}),
          };
        }),
      };
    });
    updateExerciseList(next);
  }

  function applySuggestedProgression(exIdx: number) {
    const ex = exercisesState[exIdx];
    const last = ex ? lastByExercise[ex.exerciseId] : undefined;
    if (!ex || !last) return;

    const next = exercisesState.map((item, i) => {
      if (i !== exIdx) return item;
      return {
        ...item,
        sets: item.sets.map((st) => {
          if (st.completed || st.setType === "warmup") return st;
          return {
            ...st,
            ...(item.metricType === "weight_reps" && last.suggestedWeightKg > 0
              ? { weightKg: last.suggestedWeightKg }
              : {}),
            ...(last.suggestedReps > 0 ? { reps: last.suggestedReps } : {}),
            ...(item.metricType === "seconds" && last.topDurationSec > 0
              ? { durationSec: last.topDurationSec + 5 }
              : {}),
          };
        }),
      };
    });
    updateExerciseList(next);
    setAppliedProgression((prev) => ({ ...prev, [ex.exerciseId]: true }));
  }

  function addWarmupRamp(exIdx: number) {
    const ex = exercisesState[exIdx];
    if (!ex || ex.metricType !== "weight_reps") return;
    const firstWorking = ex.sets.find((s) => s.setType !== "warmup") || ex.sets[0];
    const baseKg =
      firstWorking?.weightKg || lastByExercise[ex.exerciseId]?.suggestedWeightKg || 20;
    const roundStep = (kg: number) => Math.max(2.5, Math.round((kg / 2.5)) * 2.5);
    const ramp: OfflineSetEntry[] = [
      {
        setNumber: 1,
        setType: "warmup",
        metricType: "weight_reps",
        weightKg: roundStep(baseKg * 0.5),
        reps: 5,
        completed: false,
      },
      {
        setNumber: 2,
        setType: "warmup",
        metricType: "weight_reps",
        weightKg: roundStep(baseKg * 0.7),
        reps: 3,
        completed: false,
      },
      {
        setNumber: 3,
        setType: "warmup",
        metricType: "weight_reps",
        weightKg: roundStep(baseKg * 0.85),
        reps: 1,
        completed: false,
      },
    ];
    const next = exercisesState.map((item, i) => {
      if (i !== exIdx) return item;
      const merged = [...ramp, ...item.sets].map((s, idx) => ({
        ...s,
        setNumber: idx + 1,
      }));
      return { ...item, sets: merged };
    });
    updateExerciseList(next);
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

    const completedHardSets = exercisesState.reduce(
      (sum, ex) =>
        sum + ex.sets.filter((st) => st.completed && st.setType !== "warmup").length,
      0
    );
    const totalTonnageKg = exercisesState.reduce(
      (sum, ex) =>
        sum +
        ex.sets
          .filter((st) => st.completed && st.setType !== "warmup" && st.weightKg > 0 && st.reps > 0)
          .reduce((sSum, st) => sSum + st.weightKg * st.reps, 0),
      0
    );
    const recapCard: ShareCardPayload = {
      kind: "workout",
      athleteName:
        firebaseUser?.displayName || profile?.displayName || "8Shift Athlete",
      stageLabel: `${trainingPrefs.experienceLevel} · ${sessionMode} mode`,
      programName: currentProgram?.name || "8Shift Training",
      headline: `${dayTemplate?.code || dayId} COMPLETE`,
      subline: dayTemplate?.title || "Completed Training Session",
      metrics: [
        {
          label: "Hard Sets Logged",
          value: `${completedHardSets}`,
          accent: "#A3E635",
        },
        {
          label: "Volume Lifted",
          value:
            totalTonnageKg > 0
              ? `${kgToDisplay(totalTonnageKg, weightUnit).toLocaleString()} ${weightUnit}`
              : `${exercisesState.length} moves`,
          accent: "#FFFFFF",
        },
        {
          label: "Duration",
          value: `${durationMinutes} min`,
          accent: "#38BDF8",
        },
        {
          label: "Session RPE",
          value: `RPE ${sessionRpe}`,
          accent: "#FF4D2D",
        },
      ],
      footerStat: `8Shift Workout Recap · ${now.toISOString().slice(0, 10)}`,
    };

    try {
      if (!firebaseUser) {
        saveGuestSession(payload);
        clearDraft(draftKey);
        const guestList = getGuestSessions();
        setAllSessions(guestList);
        setLastByExercise(computeSessionProgressions(guestList).lastByExercise);
        refreshPendingSync();
        setWorkoutSharePayload(recapCard);
        setSavedMsg(
          "Saved locally in Guest Mode! Sign in with Google anytime to claim to cloud."
        );
        return;
      }

      if (!isOnline) {
        enqueueSessionSync(payload);
        clearDraft(draftKey);
        refreshPendingSync();
        setWorkoutSharePayload(recapCard);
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
        setWorkoutSharePayload(recapCard);
        setSavedMsg("Session saved! Great work.");
      } else {
        enqueueSessionSync(payload);
        refreshPendingSync();
        setWorkoutSharePayload(recapCard);
        setSavedMsg("Network issue — workout saved in local sync queue.");
      }
    } catch {
      enqueueSessionSync(payload);
      refreshPendingSync();
      setWorkoutSharePayload(recapCard);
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
    const ssInfo = supersetMeta.byIndex.get(exIdx);
    const isSuperset = Boolean(ssInfo);
    const isMainTempo = isTransform8 && phase.has3SecEccentricMainLift && exIdx === 0;
    const last = lastByExercise[ex.exerciseId];
    const meta = getExerciseMeta(ex);
    const isSwappedFromTemplate = Boolean(
      ex.autoAdaptedFrom ||
        (def && ex.exerciseName !== (ex.mode === "gym" ? def.gymName : def.homeName))
    );
    const mergedJointStress = isSwappedFromTemplate
      ? meta?.jointStress || []
      : def?.jointStress?.length
      ? def.jointStress
      : meta?.jointStress || [];
    const displaySetsCount = def?.targetSets || (isTransform8 ? targetSets : 3);
    const displayReps = def?.targetReps || (isTransform8 ? phase.reps : "8–12");
    const displayRest = def?.restSeconds || (isTransform8 ? phase.restSeconds : 75);
    const displayRpe = def?.targetRpe || (isTransform8 ? phase.rpe : "8");
    const hasWarmupSets = ex.sets.some((st) => st.setType === "warmup");
    const weightStepDisplay = weightUnit === "lbs" ? 5 : 2.5;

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
    const refE1rmKg = last?.bestE1rmKg || (bestSet ? estimateOneRepMax(bestSet.weightKg, bestSet.reps) : 0);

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
                {ssInfo ? ssInfo.label : `#${exIdx + 1}`}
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
              {meta?.variants && meta.variants.length > 1 && (
                <span className="px-2 py-0.5 rounded-md bg-zinc-900 border border-zinc-700 text-zinc-300 text-[10px] font-semibold inline-flex items-center gap-1">
                  <Layers className="w-2.5 h-2.5 text-lime-400" />
                  {meta.variants.length} angles
                </span>
              )}
            </div>

            <h3 className="font-extrabold text-base">{ex.exerciseName}</h3>

            {ex.autoAdaptedFrom && (
              <div className="mt-1 inline-flex flex-wrap items-center gap-1.5 px-2 py-0.5 rounded-md bg-teal-500/15 border border-teal-500/30 text-[11px] text-teal-200">
                <span>
                  Auto-adapted from <strong>{ex.autoAdaptedFrom.exerciseName}</strong> (
                  {ex.autoAdaptedFrom.reason})
                </span>
                <button
                  type="button"
                  onClick={() => revertAutoAdapt(exIdx)}
                  className="inline-flex items-center gap-0.5 font-bold text-white hover:underline"
                >
                  <RotateCcw className="w-2.5 h-2.5" />
                  Revert
                </button>
              </div>
            )}

            {/* Per-exercise prescription & Joint caution */}
            <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px]">
              <span className="px-2 py-0.5 rounded-md bg-zinc-900 border border-zinc-800 text-zinc-300 font-semibold">
                Target: {displaySetsCount}×{displayReps} · Rest {displayRest}s · RPE{" "}
                {displayRpe}
                {stageMode === "pro" && rpeToRirLabel(displayRpe)
                  ? ` (${rpeToRirLabel(displayRpe)})`
                  : ""}
              </span>
              {mergedJointStress.some((j) =>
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
                  {mergedJointStress
                    .filter((j) => trainingPrefs.excludedJoints.includes(j))
                    .join(", ")}
                  ) — Tap for Safe Swap
                </button>
              )}
            </div>

            {/* Guided Mode inline coaching cues */}
            {stageMode === "guided" && meta?.formCues && meta.formCues.length > 0 && (
              <div className="mt-2 rounded-xl border border-zinc-800 bg-zinc-900/60 px-2.5 py-2 space-y-1">
                {meta.formCues.slice(0, 2).map((cue) => (
                  <div
                    key={cue}
                    className="flex items-start gap-1.5 text-[11px] text-zinc-300"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5 text-lime-400 shrink-0 mt-0.5" />
                    <span>{cue}</span>
                  </div>
                ))}
              </div>
            )}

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
                {(last.readyToProgress ||
                  last.suggestedWeightKg > last.topWeightKg ||
                  last.suggestedReps > last.topReps) && (
                  <button
                    type="button"
                    onClick={() => applySuggestedProgression(exIdx)}
                    className={`px-2 py-0.5 rounded-md font-bold transition ${
                      appliedProgression[ex.exerciseId]
                        ? "bg-lime-400/20 text-lime-300 border border-lime-400/40"
                        : last.readyToProgress
                        ? "bg-amber-500/20 text-amber-200 border border-amber-500/40 hover:bg-amber-500/30"
                        : "bg-zinc-900 text-zinc-200 border border-zinc-700 hover:border-lime-400"
                    }`}
                  >
                    {appliedProgression[ex.exerciseId]
                      ? "Target Applied ✓"
                      : last.readyToProgress
                      ? "Apply 2-for-2 Bump"
                      : "Apply Target"}
                  </button>
                )}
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
                setSwapMode("smart");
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
                exIdx,
                name: ex.exerciseName,
                url: ex.assetUrl,
                bodyPart: def?.bodyPart || meta?.bodyPart,
              })
            }
            className="group relative w-full text-left block"
          >
            <MediaPreview
              url={ex.assetUrl}
              alt={ex.exerciseName}
              className="w-full h-52 sm:h-64 border border-zinc-800 group-hover:border-[#FF4D2D] transition"
            />
            <span className="absolute bottom-2.5 left-2.5 px-2 py-1 rounded-lg bg-black/75 text-[10px] font-bold text-zinc-200">
              Tap for Form Cues &amp; Angles
            </span>
            <span className="absolute top-2.5 right-2.5 p-2 rounded-xl bg-black/70 text-white opacity-80 group-hover:opacity-100 flex items-center gap-1 text-[11px] font-bold">
              <Maximize2 className="w-3.5 h-3.5" />
            </span>
          </button>

          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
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
            <div className="flex items-center gap-2.5 flex-wrap">
              {last &&
                last.sets.length > 0 &&
                ex.sets.some((st) => !st.completed && st.setType !== "warmup") && (
                  <button
                    type="button"
                    onClick={() => fillExerciseFromLast(exIdx)}
                    className="inline-flex items-center gap-1 text-lime-300 hover:text-lime-200 font-semibold"
                    title="Prefill all incomplete working sets with your last logged session"
                  >
                    <Copy className="w-3 h-3" />
                    Fill Last
                  </button>
                )}
              {stageMode === "pro" &&
                ex.metricType === "weight_reps" &&
                !hasWarmupSets && (
                  <button
                    type="button"
                    onClick={() => addWarmupRamp(exIdx)}
                    className="inline-flex items-center gap-1 text-sky-300 hover:text-sky-200 font-semibold"
                    title="Prepend 50%/70%/85% warm-up ramp sets"
                  >
                    <Flame className="w-3 h-3" />
                    + Warm-Up Ramp
                  </button>
                )}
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
        </div>

        {/* Set-by-set table */}
        <div className="space-y-2">
          <div className="grid grid-cols-12 gap-1.5 text-[11px] font-semibold text-zinc-400 px-1">
            <div className="col-span-2">Set</div>
            {ex.metricType === "weight_reps" && (
              <>
                <div className="col-span-3">Weight ({weightUnit})</div>
                <div className="col-span-3">Reps</div>
                <div className="col-span-2 text-center">
                  {stageMode === "pro" ? "RPE/RIR" : "RPE"}
                </div>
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
            const prevSetSnap = last?.sets?.[setIdx];
            const plateHint =
              ex.metricType === "weight_reps" &&
              isPlateLoadedExercise(ex.exerciseName, meta?.equipment || [])
                ? formatPlateBreakdownHint(displayW, weightUnit)
                : "";
            const pct1Rm =
              stageMode === "pro" &&
              refE1rmKg > 0 &&
              s.weightKg > 0 &&
              s.setType !== "warmup"
                ? Math.min(110, Math.round((s.weightKg / refE1rmKg) * 100))
                : 0;
            const setE1rm =
              s.weightKg > 0 && s.reps > 0 ? estimateOneRepMax(s.weightKg, s.reps) : 0;
            const isLivePr =
              Boolean(s.completed) &&
              s.setType !== "warmup" &&
              Boolean(last) &&
              ((ex.metricType === "weight_reps" &&
                ((s.weightKg > (last?.topWeightKg || 0) && s.reps > 0) ||
                  (last?.bestE1rmKg ? setE1rm > last.bestE1rmKg : false))) ||
                (ex.metricType === "reps" && s.reps > (last?.topReps || 0)) ||
                (ex.metricType === "seconds" &&
                  (s.durationSec || 0) > (last?.topDurationSec || 0)));

            return (
              <div
                key={`${s.setNumber}-${setIdx}`}
                className={`rounded-xl p-1.5 border transition space-y-1 ${
                  s.completed
                    ? "bg-lime-400/10 border-lime-400/30"
                    : "bg-zinc-900/70 border-zinc-800"
                }`}
              >
                <div className="grid grid-cols-12 gap-1.5 items-center">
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
                      <div className="col-span-3 flex items-center gap-0.5">
                        <button
                          type="button"
                          onClick={() => stepWeight(exIdx, setIdx, -weightStepDisplay)}
                          className="hidden sm:flex h-8 w-5 items-center justify-center rounded-md bg-zinc-950 border border-zinc-800 text-zinc-400 hover:text-white"
                          title={`-${weightStepDisplay} ${weightUnit}`}
                        >
                          <Minus className="w-2.5 h-2.5" />
                        </button>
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
                          className="w-full min-w-0 bg-zinc-950 border border-zinc-800 rounded-lg px-1 py-1.5 text-sm font-bold text-center"
                        />
                        <button
                          type="button"
                          onClick={() => stepWeight(exIdx, setIdx, weightStepDisplay)}
                          className="hidden sm:flex h-8 w-5 items-center justify-center rounded-md bg-zinc-950 border border-zinc-800 text-zinc-400 hover:text-white"
                          title={`+${weightStepDisplay} ${weightUnit}`}
                        >
                          <Plus className="w-2.5 h-2.5" />
                        </button>
                      </div>
                      <div className="col-span-3 flex items-center gap-0.5">
                        <button
                          type="button"
                          onClick={() => stepReps(exIdx, setIdx, -1)}
                          className="hidden sm:flex h-8 w-5 items-center justify-center rounded-md bg-zinc-950 border border-zinc-800 text-zinc-400 hover:text-white"
                          title="-1 rep"
                        >
                          <Minus className="w-2.5 h-2.5" />
                        </button>
                        <input
                          type="number"
                          inputMode="numeric"
                          value={s.reps}
                          onChange={(e) =>
                            updateSet(exIdx, setIdx, {
                              reps: Number(e.target.value),
                            })
                          }
                          className="w-full min-w-0 bg-zinc-950 border border-zinc-800 rounded-lg px-1 py-1.5 text-sm font-bold text-center"
                        />
                        <button
                          type="button"
                          onClick={() => stepReps(exIdx, setIdx, 1)}
                          className="hidden sm:flex h-8 w-5 items-center justify-center rounded-md bg-zinc-950 border border-zinc-800 text-zinc-400 hover:text-white"
                          title="+1 rep"
                        >
                          <Plus className="w-2.5 h-2.5" />
                        </button>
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
                              {stageMode === "pro" ? `${v} (${10 - v})` : v}
                            </option>
                          ))}
                        </select>
                      </div>
                    </>
                  )}

                  {ex.metricType === "reps" && (
                    <>
                      <div className="col-span-5 flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => stepReps(exIdx, setIdx, -1)}
                          className="h-8 w-7 flex items-center justify-center rounded-lg bg-zinc-950 border border-zinc-800 text-zinc-400 hover:text-white"
                        >
                          <Minus className="w-3 h-3" />
                        </button>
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
                        <button
                          type="button"
                          onClick={() => stepReps(exIdx, setIdx, 1)}
                          className="h-8 w-7 flex items-center justify-center rounded-lg bg-zinc-950 border border-zinc-800 text-zinc-400 hover:text-white"
                        >
                          <Plus className="w-3 h-3" />
                        </button>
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

                {/* Inline Micro-Row: Copy Prev, Plate Hint, %1RM (Pro), Live PR */}
                {(prevSetSnap || plateHint || pct1Rm > 0 || isLivePr) && (
                  <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-[10px]">
                    <div className="flex flex-wrap items-center gap-2">
                      {prevSetSnap && !s.completed && (
                        <button
                          type="button"
                          onClick={() => copyPrevSet(exIdx, setIdx)}
                          className="inline-flex items-center gap-1 text-zinc-400 hover:text-white font-semibold"
                        >
                          <Copy className="w-2.5 h-2.5" />
                          Copy prev:{" "}
                          {ex.metricType === "seconds"
                            ? `${prevSetSnap.durationSec || 30}s`
                            : prevSetSnap.weightKg > 0
                            ? `${kgToDisplay(prevSetSnap.weightKg, weightUnit)}${weightUnit}×${prevSetSnap.reps}`
                            : `${prevSetSnap.reps} reps`}
                        </button>
                      )}
                      {plateHint && (
                        <button
                          type="button"
                          onClick={() =>
                            setCalcTarget({
                              name: ex.exerciseName,
                              weightKg: s.weightKg || 20,
                              reps: s.reps || 8,
                            })
                          }
                          className="px-1.5 py-0.5 rounded bg-zinc-950 border border-zinc-800 hover:border-[#FF4D2D]/60 text-zinc-300 font-semibold transition"
                          title="Open barbell plate calculator"
                        >
                          {plateHint}
                        </button>
                      )}
                      {pct1Rm > 0 && (
                        <span className="px-1.5 py-0.5 rounded bg-sky-500/15 text-sky-300 font-bold">
                          {pct1Rm}% 1RM
                        </span>
                      )}
                    </div>
                    {isLivePr && (
                      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-amber-400/20 text-amber-300 font-black">
                        <Award className="w-3 h-3" />
                        NEW PR!
                      </span>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  // Group exercises cleanly into standalone cards + linked superset cards
  const renderBlocks = (() => {
    const blocks: { kind: "single" | "superset"; groupKey?: string; indices: number[] }[] = [];
    const seenGroups = new Set<string>();

    exercisesState.forEach((_, idx) => {
      const ss = supersetMeta.byIndex.get(idx);
      if (!ss) {
        blocks.push({ kind: "single", indices: [idx] });
      } else if (!seenGroups.has(ss.groupKey)) {
        seenGroups.add(ss.groupKey);
        blocks.push({
          kind: "superset",
          groupKey: ss.groupKey,
          indices: supersetMeta.groups.get(ss.groupKey) || [idx],
        });
      }
    });
    return blocks;
  })();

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
              {programKey === "ondemand"
                ? `ON-DEMAND · ${(currentProgram?.difficulty || stageMode).toUpperCase()}`
                : `${dayTemplate.code} · ${
                    isTransform8
                      ? `${phase.code} ${phase.name}`
                      : `${currentProgram?.name || "Training"} · Week ${week}/${totalWeeks}`
                  }`}
            </span>
            <h1 className="text-xl font-black">{dayTemplate.title}</h1>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowRpeGuide(true)}
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-zinc-700 bg-zinc-900 text-zinc-300 hover:border-zinc-500 text-xs font-bold transition"
              title="Open RPE Effort Scale & Progression Guide"
            >
              <BookOpen className="w-3.5 h-3.5 text-[#FF4D2D]" />
              <span className="hidden sm:inline">Guide</span>
            </button>

            <button
              type="button"
              onClick={handleCacheWorkoutOffline}
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-zinc-700 bg-zinc-900 text-zinc-300 hover:border-lime-400/50 hover:text-lime-300 text-xs font-bold transition"
              title="Cache this track's demos & JSON for offline gym use"
            >
              <Download className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Offline</span>
            </button>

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
          <div className="flex flex-wrap items-center gap-2">
            {isTransform8 ? (
              <>
                <span className="px-2.5 py-1 rounded-lg bg-zinc-900 border border-zinc-800 font-semibold">
                  {targetSets} Sets × {phase.reps} Reps
                </span>
                <span className="px-2.5 py-1 rounded-lg bg-zinc-900 border border-zinc-800 font-semibold">
                  Rest: {phase.restLabel}
                </span>
                <span className="px-2.5 py-1 rounded-lg bg-[#FF4D2D]/15 border border-[#FF4D2D]/30 text-[#FF4D2D] font-bold">
                  RPE {phase.rpe}
                </span>
              </>
            ) : (
              <>
                <span className="px-2.5 py-1 rounded-lg bg-zinc-900 border border-zinc-800 font-semibold capitalize">
                  {currentProgram?.difficulty || "intermediate"} ·{" "}
                  {dayTemplate.exercises.length} exercises
                </span>
                <span className="px-2.5 py-1 rounded-lg bg-zinc-900 border border-zinc-800 font-semibold">
                  {dayTemplate.muscleFocus}
                </span>
              </>
            )}

            <div
              className="inline-flex rounded-lg border border-zinc-800 bg-zinc-900 p-0.5 text-[11px] font-bold"
              title="Adjust coaching & metric density"
            >
              {(
                [
                  { id: "guided", label: "Guided" },
                  { id: "standard", label: "Standard" },
                  { id: "pro", label: "Pro" },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setStageModeOverride(m.id)}
                  className={`px-2 py-0.5 rounded-md transition ${
                    stageMode === m.id
                      ? "bg-[#FF4D2D] text-white"
                      : "text-zinc-400 hover:text-zinc-200"
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          {draftSavedAt && (
            <span className="text-[11px] text-zinc-500">
              Draft auto-saved · {draftSavedAt}
            </span>
          )}
        </div>

        {(conflictIndices.length > 0 ||
          exercisesState.some((e) => Boolean(e.autoAdaptedFrom)) ||
          offlineCachedMsg) && (
          <div className="pt-2 border-t border-zinc-800/80 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              {conflictIndices.length > 0 && (
                <button
                  type="button"
                  disabled={adaptingAuto}
                  onClick={() => adaptExercisesForProfile(true)}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-teal-500/20 border border-teal-500/40 text-teal-200 font-bold hover:bg-teal-500/30 transition disabled:opacity-50"
                >
                  <ShieldCheck className="w-3.5 h-3.5" />
                  {adaptingAuto
                    ? "Adapting..."
                    : `Auto-Adapt ${conflictIndices.length} Exercise${
                        conflictIndices.length > 1 ? "s" : ""
                      } for Gear & Joints`}
                </button>
              )}
              {exercisesState.some((e) => Boolean(e.autoAdaptedFrom)) && (
                <button
                  type="button"
                  onClick={revertAllAutoAdapted}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-zinc-900 border border-zinc-700 text-zinc-300 font-semibold hover:text-white transition"
                >
                  <RotateCcw className="w-3 h-3" />
                  Revert Auto-Adapted (
                  {exercisesState.filter((e) => Boolean(e.autoAdaptedFrom)).length})
                </button>
              )}
            </div>
            {offlineCachedMsg && (
              <span className="text-[11px] text-lime-300 font-semibold">
                {offlineCachedMsg}
              </span>
            )}
          </div>
        )}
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

      {/* Dynamic Exercises & Linked Supersets */}
      <div className="space-y-4">
        {renderBlocks.map((block) =>
          block.kind === "single" ? (
            renderExerciseCard(exercisesState[block.indices[0]], block.indices[0])
          ) : (
            <section
              key={`ss-${block.groupKey}`}
              className="rounded-2xl border-2 border-[#FF4D2D]/50 bg-[#FF4D2D]/5 p-3 sm:p-4 space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 px-1">
                <div>
                  <span className="px-2 py-0.5 rounded-md bg-[#FF4D2D] text-white text-[10px] font-black uppercase">
                    Linked Superset ·{" "}
                    {block.indices
                      .map((idx) => supersetMeta.byIndex.get(idx)?.label)
                      .join(" ↔ ")}
                  </span>
                  <p className="text-xs text-zinc-300 mt-1">
                    Alternate sets back-to-back — rest timer fires after completing the final move in the group.
                  </p>
                </div>
              </div>
              <div className="space-y-3">
                {block.indices.map((idx) =>
                  renderExerciseCard(exercisesState[idx], idx)
                )}
              </div>
            </section>
          )
        )}
      </div>

      {/* Conditioning / Interval Timer Dock */}
      <IntervalTimerDock onBeep={playBeep} onVibrate={vibratePulse} />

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
          <div className="rounded-xl bg-lime-400/15 border border-lime-400/30 p-3 text-xs font-bold text-lime-300 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              {isOnline ? (
                <Sparkles className="w-4 h-4 shrink-0" />
              ) : (
                <CloudOff className="w-4 h-4 shrink-0" />
              )}
              <span>{savedMsg}</span>
            </div>
            <div className="flex items-center gap-2">
              {workoutSharePayload && (
                <button
                  type="button"
                  onClick={() => setShowShareModal(true)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-zinc-900 border border-lime-400/40 text-lime-200 hover:bg-zinc-800"
                >
                  <Share2 className="w-3.5 h-3.5" />
                  Share Recap
                </button>
              )}
              <Link
                href="/"
                className="px-2.5 py-1 rounded-lg bg-lime-400 text-zinc-950 font-black"
              >
                Dashboard
              </Link>
            </div>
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
                  onClick={() => setSwapMode("progressions")}
                  className={`px-3 py-1 rounded-lg transition ${
                    swapMode === "progressions"
                      ? "bg-[#FF4D2D] text-white"
                      : "text-zinc-400"
                  }`}
                >
                  Easier / Harder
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

            {swapMode !== "progressions" && (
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
            )}

            {swapMode === "progressions" ? (
              <div className="overflow-y-auto space-y-4 pr-1">
                {(
                  [
                    { title: "Easier Regressions", items: swapProgressions.easier, cls: "text-lime-300" },
                    { title: "Harder Progressions", items: swapProgressions.harder, cls: "text-[#FF4D2D]" },
                    { title: "Same-Level Alternatives", items: swapProgressions.lateral, cls: "text-sky-300" },
                  ] as const
                ).map((group) => (
                  <div key={group.title} className="space-y-2">
                    <div className={`text-xs font-black ${group.cls}`}>
                      {group.title}
                    </div>
                    {group.items.length === 0 ? (
                      <div className="text-[11px] text-zinc-500">
                        No matches in this tier.
                      </div>
                    ) : (
                      <div className="grid grid-cols-2 gap-2.5">
                        {group.items.map((opt) => (
                          <button
                            key={opt._id}
                            type="button"
                            onClick={() => {
                              const next = exercisesState.map((ex, idx) =>
                                idx === swapTargetIdx
                                  ? {
                                      ...ex,
                                      exerciseName: opt.name,
                                      assetUrl: opt.url,
                                      metricType: (opt.metricType as MetricType) || ex.metricType,
                                    }
                                  : ex
                              );
                              updateExerciseList(next);
                              setSwapTargetIdx(null);
                            }}
                            className="text-left rounded-xl border border-zinc-800 bg-zinc-900/80 hover:border-[#FF4D2D] p-2 space-y-1.5 transition"
                          >
                            <MediaPreview
                              url={opt.url}
                              alt={opt.name}
                              mode="poster-hover"
                              className="w-full h-24"
                            />
                            <div className="text-xs font-bold line-clamp-1">
                              {opt.name}
                            </div>
                            <div className="text-[10px] text-zinc-400 capitalize truncate">
                              {opt.difficulty}
                              {opt.equipment?.[0] ? ` · ${opt.equipment[0]}` : ""}
                            </div>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            ) : (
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
                      {a.variantCount && a.variantCount > 1
                        ? ` · ${a.variantCount} demos`
                        : ""}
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
            )}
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

      {(() => {
        const activeEx = fullscreenEx ? exercisesState[fullscreenEx.exIdx] : undefined;
        const activeMeta = activeEx ? getExerciseMeta(activeEx) : undefined;
        const activeDef = fullscreenEx ? dayTemplate.exercises[fullscreenEx.exIdx] : undefined;
        return (
          <ExerciseModal
            open={Boolean(fullscreenEx)}
            onClose={() => setFullscreenEx(null)}
            name={fullscreenEx?.name || ""}
            url={fullscreenEx?.url}
            bodyPart={fullscreenEx?.bodyPart || activeMeta?.bodyPart}
            format={activeMeta?.format}
            primaryMuscle={activeMeta?.primaryMuscle}
            secondaryMuscles={activeMeta?.secondaryMuscles}
            movementPattern={activeMeta?.movementPattern || activeDef?.movementPattern}
            equipment={activeMeta?.equipment}
            difficulty={activeMeta?.difficulty}
            jointStress={
              activeDef?.jointStress?.length
                ? activeDef.jointStress
                : activeMeta?.jointStress
            }
            formCues={activeMeta?.formCues}
            variants={activeMeta?.variants}
            easierOptions={modalProgressions.easier}
            harderOptions={modalProgressions.harder}
            history={
              fullscreenEx
                ? getExerciseHistorySeries(allSessions, fullscreenEx.name, 6)
                : undefined
            }
            weightUnit={weightUnit}
            onPickProgression={
              fullscreenEx
                ? (opt) => {
                    const next = exercisesState.map((ex, idx) =>
                      idx === fullscreenEx.exIdx
                        ? {
                            ...ex,
                            exerciseName: opt.name,
                            assetUrl: opt.url,
                            metricType:
                              (opt.metricType as MetricType) || ex.metricType,
                          }
                        : ex
                    );
                    updateExerciseList(next);
                  }
                : undefined
            }
            subtitle={
              activeDef
                ? `${activeDef.targetSets || targetSets} Sets × ${
                    activeDef.targetReps || (isTransform8 ? phase.reps : "8–12")
                  } Reps · RPE ${activeDef.targetRpe || (isTransform8 ? phase.rpe : "8")}`
                : `${targetSets} Sets × ${phase.reps} Reps · RPE ${phase.rpe}`
            }
          />
        );
      })()}

      {showShareModal && workoutSharePayload && (
        <ShareSummaryCardModal
          payload={workoutSharePayload}
          onClose={() => setShowShareModal(false)}
        />
      )}

      {showRpeGuide && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="RPE and Progression Guide"
          onClick={() => setShowRpeGuide(false)}
          className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5 overflow-hidden"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xl max-h-[88dvh] flex flex-col rounded-2xl sm:rounded-3xl border border-zinc-800 bg-[#131318] shadow-2xl overflow-hidden"
          >
            <div className="shrink-0 flex items-center justify-between gap-3 px-4 py-3.5 sm:px-5 border-b border-zinc-800">
              <div>
                <div className="text-[11px] font-black uppercase tracking-wider text-[#FF4D2D]">
                  In-Session Guide
                </div>
                <h3 className="text-base sm:text-lg font-black text-white">
                  RPE Scale &amp; Progression Rules
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowRpeGuide(false)}
                aria-label="Close guide"
                className="p-2 rounded-full bg-zinc-900 border border-zinc-700 hover:border-zinc-500 text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-5 space-y-4">
              {isTransform8 && (
                <div className="rounded-xl border border-[#FF4D2D]/30 bg-[#FF4D2D]/10 p-3 text-xs space-y-1">
                  <div className="font-black text-[#FF4D2D]">
                    Active Phase: {phase.code} · {phase.name}
                  </div>
                  <p className="text-zinc-200">{phase.note}</p>
                </div>
              )}

              <div className="space-y-2">
                <div className="text-[11px] font-black uppercase tracking-wider text-zinc-400">
                  Effort Rating (RPE &amp; Reps in Reserve)
                </div>
                {BLUEPRINT_RPE_SCALE.map((row) => (
                  <div
                    key={row.rpe}
                    className="flex items-start justify-between gap-3 rounded-xl bg-zinc-900/80 border border-zinc-800 p-2.5 text-xs"
                  >
                    <div>
                      <span className="font-black text-white">RPE {row.rpe}</span>
                      <span className="text-zinc-400 ml-1.5">({row.rir})</span>
                      <p className="text-zinc-400 text-[11px] mt-0.5">
                        {row.description}
                      </p>
                    </div>
                    <span className="px-2 py-0.5 rounded bg-zinc-800 text-[10px] font-bold shrink-0">
                      {row.label}
                    </span>
                  </div>
                ))}
              </div>

              <div className="space-y-2">
                <div className="text-[11px] font-black uppercase tracking-wider text-lime-400">
                  Progression &amp; Safety Rules
                </div>
                {BLUEPRINT_PROGRESSION_RULES.map((rule) => (
                  <div
                    key={rule.id}
                    className="rounded-xl bg-zinc-900/80 border border-zinc-800 p-2.5 text-xs space-y-0.5"
                  >
                    <div className="font-bold text-white">{rule.title}</div>
                    <p className="text-zinc-400 text-[11px] leading-relaxed">
                      {rule.detail}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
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
