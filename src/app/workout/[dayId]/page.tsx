"use client";

import React, { Suspense, useEffect, useState, useMemo, useRef } from "react";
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
} from "lucide-react";
import { useApp, ProgramExerciseDTO } from "@/context/AppContext";
import { getPhaseForWeek, RPE_SCALE } from "@/lib/program-data";
import { MediaPreview } from "@/components/MediaPreview";
import { ExerciseModal } from "@/components/ExerciseModal";
import { ProtectedRoute } from "@/components/ProtectedRoute";

interface SetEntry {
  setNumber: number;
  weightKg: number;
  reps: number;
  rpe?: number;
  completed: boolean;
}

interface ExerciseState {
  exerciseId: string;
  exerciseName: string;
  mode: "home" | "gym";
  assetUrl?: string;
  sets: SetEntry[];
}

interface AssetOption {
  _id: string;
  name: string;
  bodyPart: string;
  format: "gif" | "mp4" | "jpg" | "png";
  url: string;
}

function playBeep() {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.value = 880;
    gain.gain.value = 0.15;
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.22);
  } catch {
    // ignore audio errors
  }
}

function WorkoutPlayerInner() {
  const params = useParams<{ dayId: string }>();
  const searchParams = useSearchParams();
  const router = useRouter();
  const dayId = (params.dayId || "A").toUpperCase() as "A" | "B" | "C" | "D";

  const {
    firebaseUser,
    profile,
    authFetch,
    programDays,
    warmup,
    cooldown,
    loginWithGoogle,
  } = useApp();

  const initialWeek = Math.max(
    1,
    Math.min(8, Number(searchParams.get("week")) || 1)
  );
  const initialMode =
    searchParams.get("mode") === "gym" || profile?.defaultMode === "gym"
      ? "gym"
      : "home";

  const [week, setWeek] = useState<number>(initialWeek);
  const [sessionMode, setSessionMode] = useState<"home" | "gym">(initialMode);
  const [warmupOpen, setWarmupOpen] = useState(true);
  const [warmupDone, setWarmupDone] = useState<Record<string, boolean>>({});
  const [cooldownDone, setCooldownDone] = useState<Record<string, boolean>>({});
  const [exercisesOverride, setExercisesOverride] = useState<ExerciseState[] | null>(null);
  const [sessionRpe, setSessionRpe] = useState<number>(7);
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  // Rest Timer
  const [restRemaining, setRestRemaining] = useState<number>(0);
  const [restActive, setRestActive] = useState(false);

  // 3-sec Tempo Pacer
  const [tempoCount, setTempoCount] = useState<number | null>(null);

  // Swap modal
  const [swapTargetIdx, setSwapTargetIdx] = useState<number | null>(null);
  const [swapQuery, setSwapQuery] = useState("");
  const [swapAssets, setSwapAssets] = useState<AssetOption[]>([]);

  // Fullscreen exercise modal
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
  const targetSets = week === 8 ? Math.ceil(phase.sets / 2) : phase.sets;
  const dayTemplate = useMemo(
    () => programDays.find((d) => d.dayId === dayId),
    [programDays, dayId]
  );

  const defaultExercises = useMemo<ExerciseState[]>(() => {
    if (!dayTemplate) return [];
    return dayTemplate.exercises.map((ex: ProgramExerciseDTO) => ({
      exerciseId: ex.exerciseId,
      exerciseName: sessionMode === "gym" ? ex.gymName : ex.homeName,
      mode: sessionMode,
      assetUrl: sessionMode === "gym" ? ex.gymAssetUrl : ex.homeAssetUrl,
      sets: Array.from({ length: targetSets }, (_, i) => ({
        setNumber: i + 1,
        weightKg: 0,
        reps: 10,
        completed: false,
      })),
    }));
  }, [dayTemplate, sessionMode, targetSets]);

  const exercisesState = exercisesOverride ?? defaultExercises;

  useEffect(() => {
    if (!dayTemplate || !firebaseUser) return;
    let active = true;

    const buildDefault = (ex: ProgramExerciseDTO): ExerciseState => ({
      exerciseId: ex.exerciseId,
      exerciseName: sessionMode === "gym" ? ex.gymName : ex.homeName,
      mode: sessionMode,
      assetUrl: sessionMode === "gym" ? ex.gymAssetUrl : ex.homeAssetUrl,
      sets: Array.from({ length: targetSets }, (_, i) => ({
        setNumber: i + 1,
        weightKg: 0,
        reps: 10,
        completed: false,
      })),
    });

    authFetch("/api/sessions")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!active) return;
        const existing = (data?.sessions || []).find(
          (s: { week: number; dayId: string }) =>
            s.week === week && s.dayId === dayId
        );
        if (existing && existing.exercises?.length) {
          setExercisesOverride(
            dayTemplate.exercises.map((ex) => {
              const savedEx = existing.exercises.find(
                (e: { exerciseId: string }) => e.exerciseId === ex.exerciseId
              );
              if (savedEx) {
                return {
                  exerciseId: ex.exerciseId,
                  exerciseName: savedEx.exerciseName,
                  mode: savedEx.mode || sessionMode,
                  assetUrl:
                    savedEx.swappedAssetUrl ||
                    (savedEx.mode === "gym" ? ex.gymAssetUrl : ex.homeAssetUrl),
                  sets: savedEx.sets || [],
                };
              }
              return buildDefault(ex);
            })
          );
          if (existing.sessionRpe) setSessionRpe(existing.sessionRpe);
          if (existing.notes) setNotes(existing.notes);
        } else {
          setExercisesOverride(null);
        }
      })
      .catch(() => {
        if (active) setExercisesOverride(null);
      });

    return () => {
      active = false;
    };
  }, [dayTemplate, week, dayId, targetSets, sessionMode, firebaseUser, authFetch]);

  useEffect(() => {
    if (!restActive || restRemaining <= 0) return;
    const timer = setInterval(() => {
      setRestRemaining((prev) => {
        if (prev <= 1) {
          setRestActive(false);
          playBeep();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [restActive, restRemaining]);

  useEffect(() => {
    if (tempoCount === null) return;
    const id = setTimeout(() => {
      if (tempoCount <= 1) {
        setTempoCount(null);
        playBeep();
      } else {
        setTempoCount(tempoCount - 1);
      }
    }, 1000);
    return () => clearTimeout(id);
  }, [tempoCount]);

  useEffect(() => {
    if (swapTargetIdx === null) return;
    const exDef = dayTemplate?.exercises[swapTargetIdx];
    const bp = exDef?.bodyPart || "";
    const params = new URLSearchParams({ limit: "24" });
    if (swapQuery.trim()) params.set("q", swapQuery.trim());
    else if (bp) params.set("bodyPart", bp);

    fetch(`/api/assets?${params.toString()}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.assets) setSwapAssets(d.assets);
      })
      .catch(() => {});
  }, [swapTargetIdx, swapQuery, dayTemplate]);

  function toggleModeForAll(newMode: "home" | "gym") {
    setSessionMode(newMode);
    if (!dayTemplate) return;
    setExercisesOverride((prev) =>
      (prev ?? defaultExercises).map((ex, i) => {
        const def = dayTemplate.exercises[i];
        if (!def) return ex;
        return {
          ...ex,
          mode: newMode,
          exerciseName: newMode === "gym" ? def.gymName : def.homeName,
          assetUrl: newMode === "gym" ? def.gymAssetUrl : def.homeAssetUrl,
        };
      })
    );
  }

  function updateSet(
    exIdx: number,
    setIdx: number,
    patch: Partial<SetEntry>
  ) {
    setExercisesOverride((prev) =>
      (prev ?? defaultExercises).map((ex, i) => {
        if (i !== exIdx) return ex;
        const nextSets = ex.sets.map((s, j) =>
          j === setIdx ? { ...s, ...patch } : s
        );
        return { ...ex, sets: nextSets };
      })
    );

    if (patch.completed === true) {
      setRestRemaining(phase.restSeconds);
      setRestActive(true);
    }
  }

  async function handleSaveSession() {
    if (!firebaseUser) {
      await loginWithGoogle();
      return;
    }
    setSaving(true);
    setSavedMsg(null);
    try {
      const durationMinutes = Math.max(
        1,
        Math.round((Date.now() - startTimeRef.current) / 60000)
      );
      const res = await authFetch("/api/sessions", {
        method: "POST",
        body: JSON.stringify({
          week,
          dayId,
          mode: sessionMode,
          sessionDate: new Date().toISOString().slice(0, 10),
          warmupCompleted: Object.values(warmupDone).some(Boolean),
          cooldownCompleted: Object.values(cooldownDone).some(Boolean),
          exercises: exercisesState.map((ex) => ({
            exerciseId: ex.exerciseId,
            exerciseName: ex.exerciseName,
            mode: ex.mode,
            swappedAssetUrl: ex.assetUrl,
            sets: ex.sets,
          })),
          sessionRpe,
          durationMinutes,
          notes,
          completed: true,
        }),
      });
      if (res.ok) {
        setSavedMsg("Session saved! Great work.");
        setTimeout(() => router.push("/"), 1200);
      }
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

  return (
    <div className="space-y-5 pb-24">
      {/* Header Controls */}
      <div className="rounded-2xl border border-zinc-800 bg-[#131318] p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-[#FF4D2D]">
              {dayTemplate.code} · {phase.code} {phase.name}
            </span>
            <h1 className="text-xl font-black">{dayTemplate.title}</h1>
          </div>

          <div className="flex items-center gap-2">
            <select
              value={week}
              onChange={(e) => setWeek(Number(e.target.value))}
              className="bg-zinc-900 border border-zinc-700 rounded-xl px-2.5 py-1.5 text-xs font-bold"
            >
              {Array.from({ length: 8 }, (_, i) => i + 1).map((w) => (
                <option key={w} value={w}>
                  Week {w}
                </option>
              ))}
            </select>

            <div className="flex rounded-xl border border-zinc-700 bg-zinc-900 p-0.5 text-xs font-bold">
              <button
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

        <div className="flex flex-wrap gap-2 text-xs">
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
      </div>

      {/* Warm-Up Accordion */}
      <div className="rounded-2xl border border-zinc-800 bg-[#131318] overflow-hidden">
        <button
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
          <div className="px-4 pb-3 space-y-2 border-t border-zinc-800/80 pt-2.5">
            {warmup.map((item) => (
              <label
                key={item.id}
                className="flex items-center justify-between gap-2 text-xs py-1 cursor-pointer"
              >
                <div className="flex items-center gap-2.5">
                  <input
                    type="checkbox"
                    checked={Boolean(warmupDone[item.id])}
                    onChange={(e) =>
                      setWarmupDone((p) => ({ ...p, [item.id]: e.target.checked }))
                    }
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
        )}
      </div>

      {/* Exercises List */}
      <div className="space-y-4">
        {exercisesState.map((ex, exIdx) => {
          const def = dayTemplate.exercises[exIdx];
          const isSuperset = phase.hasSupersetLastTwo && exIdx >= 4;
          const isMainTempo = phase.has3SecEccentricMainLift && exIdx === 0;

          return (
            <div
              key={ex.exerciseId}
              className={`rounded-2xl border p-4 space-y-3 bg-[#131318] ${
                isSuperset ? "border-[#FF4D2D]/50" : "border-zinc-800"
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-1.5 mb-1">
                    <span className="px-2 py-0.5 rounded-md bg-zinc-800 text-[11px] font-black">
                      #{exIdx + 1}
                    </span>
                    {def?.isFinisher && (
                      <span className="px-2 py-0.5 rounded-md bg-[#FF4D2D]/20 text-[#FF4D2D] text-[10px] font-black">
                        FINISHER
                      </span>
                    )}
                    {isSuperset && (
                      <span className="px-2 py-0.5 rounded-md bg-amber-500/20 text-amber-300 text-[10px] font-black">
                        SUPERSET
                      </span>
                    )}
                    {isMainTempo && (
                      <button
                        onClick={() => setTempoCount(3)}
                        className="px-2 py-0.5 rounded-md bg-sky-500/20 text-sky-300 text-[10px] font-black flex items-center gap-1"
                      >
                        <Timer className="w-3 h-3" />
                        {tempoCount !== null
                          ? `Lowering: ${tempoCount}s`
                          : "3s LOWERING"}
                      </button>
                    )}
                  </div>
                  <h3 className="font-extrabold text-base">{ex.exerciseName}</h3>
                </div>

                <button
                  onClick={() => {
                    setSwapQuery("");
                    setSwapTargetIdx(exIdx);
                  }}
                  className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-zinc-700 bg-zinc-900 text-xs font-semibold hover:border-zinc-500 shrink-0"
                >
                  <ArrowLeftRight className="w-3.5 h-3.5" />
                  Swap
                </button>
              </div>

              {/* Media Preview (tap for full-screen) */}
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

              {/* Set-by-set table */}
              <div className="space-y-2">
                <div className="grid grid-cols-12 gap-2 text-[11px] font-semibold text-zinc-400 px-1">
                  <div className="col-span-2">Set</div>
                  <div className="col-span-4">Weight (kg)</div>
                  <div className="col-span-4">Reps</div>
                  <div className="col-span-2 text-right">Done</div>
                </div>
                {ex.sets.map((s, setIdx) => (
                  <div
                    key={s.setNumber}
                    className={`grid grid-cols-12 gap-2 items-center rounded-xl p-1.5 border transition ${
                      s.completed
                        ? "bg-lime-400/10 border-lime-400/30"
                        : "bg-zinc-900/70 border-zinc-800"
                    }`}
                  >
                    <div className="col-span-2 text-xs font-black pl-2">
                      #{s.setNumber}
                    </div>
                    <div className="col-span-4">
                      <input
                        type="number"
                        inputMode="decimal"
                        value={s.weightKg}
                        onChange={(e) =>
                          updateSet(exIdx, setIdx, {
                            weightKg: Number(e.target.value),
                          })
                        }
                        className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-2 py-1.5 text-sm font-bold text-center"
                      />
                    </div>
                    <div className="col-span-4">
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
                    <div className="col-span-2 flex justify-end">
                      <button
                        onClick={() =>
                          updateSet(exIdx, setIdx, { completed: !s.completed })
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
                ))}
              </div>
            </div>
          );
        })}
      </div>

      {/* Cool-Down Checklist */}
      <div className="rounded-2xl border border-zinc-800 bg-[#131318] p-4 space-y-2.5">
        <h3 className="font-bold text-sm">Cool-Down &amp; Stretch</h3>
        {cooldown.map((item) => (
          <label
            key={item.id}
            className="flex items-center justify-between gap-2 text-xs py-1 cursor-pointer"
          >
            <div className="flex items-center gap-2.5">
              <input
                type="checkbox"
                checked={Boolean(cooldownDone[item.id])}
                onChange={(e) =>
                  setCooldownDone((p) => ({ ...p, [item.id]: e.target.checked }))
                }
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
                onClick={() => setSessionRpe(r.value)}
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
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Session notes (energy, form cues, pain/swap notes)..."
          rows={2}
          className="w-full rounded-xl bg-zinc-900 border border-zinc-800 p-3 text-xs text-white"
        />

        {savedMsg && (
          <div className="rounded-xl bg-lime-400/15 border border-lime-400/30 p-3 text-xs font-bold text-lime-300 flex items-center gap-2">
            <Sparkles className="w-4 h-4" />
            {savedMsg}
          </div>
        )}

        <button
          onClick={handleSaveSession}
          disabled={saving}
          className="w-full py-3.5 rounded-xl bg-[#FF4D2D] hover:bg-[#ff6245] disabled:opacity-50 text-white font-black text-sm flex items-center justify-center gap-2 shadow-lg shadow-[#FF4D2D]/25 transition"
        >
          <Save className="w-4 h-4" />
          {saving ? "Saving..." : "Complete & Save Session"}
        </button>
      </div>

      {/* Floating Rest Timer Bar */}
      {restActive && (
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
              onClick={() => setRestRemaining((r) => Math.max(5, r - 15))}
              className="px-2.5 py-1.5 rounded-lg bg-zinc-800 text-xs font-bold"
            >
              -15s
            </button>
            <button
              onClick={() => setRestRemaining((r) => r + 15)}
              className="px-2.5 py-1.5 rounded-lg bg-zinc-800 text-xs font-bold"
            >
              +15s
            </button>
            <button
              onClick={() => {
                setRestActive(false);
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

      {/* Swap Exercise Modal */}
      {swapTargetIdx !== null && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-end sm:items-center justify-center p-4">
          <div className="w-full max-w-lg rounded-2xl border border-zinc-800 bg-[#131318] p-4 max-h-[80vh] flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-sm">Swap Exercise from Library</h3>
              <button
                onClick={() => setSwapTargetIdx(null)}
                className="p-1 rounded-lg hover:bg-zinc-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="relative">
              <Search className="w-4 h-4 text-zinc-500 absolute left-3 top-2.5" />
              <input
                type="text"
                value={swapQuery}
                onChange={(e) => setSwapQuery(e.target.value)}
                placeholder="Search exercises (e.g. Squat, Push Up, Curl)..."
                className="w-full pl-9 pr-3 py-2 rounded-xl bg-zinc-900 border border-zinc-800 text-xs"
              />
            </div>

            <div className="overflow-y-auto grid grid-cols-2 gap-2.5 pr-1">
              {swapAssets.map((a) => (
                <button
                  key={a._id}
                  onClick={() => {
                    setExercisesOverride((prev) =>
                      (prev ?? defaultExercises).map((ex, idx) =>
                        idx === swapTargetIdx
                          ? { ...ex, exerciseName: a.name, assetUrl: a.url }
                          : ex
                      )
                    );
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
                  <div className="text-[10px] text-zinc-400">
                    {a.bodyPart} · {a.format.toUpperCase()}
                  </div>
                </button>
              ))}
              {swapAssets.length === 0 && (
                <div className="col-span-2 py-8 text-center text-xs text-zinc-500">
                  No assets found in database yet. Run upload:cloudinary or add via Admin.
                </div>
              )}
            </div>
          </div>
        </div>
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
    <ProtectedRoute>
      <Suspense
        fallback={
          <div className="py-12 text-center text-zinc-400 text-sm">
            Loading workout...
          </div>
        }
      >
        <WorkoutPlayerInner />
      </Suspense>
    </ProtectedRoute>
  );
}
