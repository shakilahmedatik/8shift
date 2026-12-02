"use client";

import React, { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Sparkles,
  Play,
  RefreshCw,
  Clock,
  Dumbbell,
  ShieldCheck,
} from "lucide-react";
import { useApp, ProgramTemplateDTO } from "@/context/AppContext";
import { MediaPreview } from "@/components/MediaPreview";
import { DEFAULT_GUEST_PREFS, saveOnDemandProgram } from "@/lib/offline-store";
import { useHydrated } from "@/lib/use-hydrated";
import type { GeneratorFocus } from "@/app/api/sessions/generate/route";

const FOCUS_OPTIONS: { id: GeneratorFocus; label: string; desc: string }[] = [
  { id: "full_body", label: "Full Body", desc: "Balanced squat, hinge, push, pull & core" },
  { id: "upper_push", label: "Upper Push", desc: "Chest, front/side delts & triceps" },
  { id: "upper_pull", label: "Upper Pull", desc: "Lats, upper back, rear delts & biceps" },
  { id: "legs_glutes", label: "Legs & Glutes", desc: "Quads, hamstrings, glutes & calves" },
  { id: "arms", label: "Arms & Delts", desc: "Biceps, triceps, shoulders & forearms" },
  { id: "core_conditioning", label: "Core & Conditioning", desc: "Metabolic output & core endurance" },
  { id: "mobility", label: "Mobility & Recovery", desc: "Spine, shoulders, hips & joint prep" },
];

function GenerateWorkoutInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const hydrated = useHydrated();
  const { trainingPrefs } = useApp();
  const activePrefs = hydrated ? trainingPrefs : DEFAULT_GUEST_PREFS;

  const paramGoal = searchParams.get("goal") as GeneratorFocus | null;
  const validGoal = FOCUS_OPTIONS.some((o) => o.id === paramGoal)
    ? (paramGoal as GeneratorFocus)
    : "full_body";
  const paramMinutes = Number(searchParams.get("minutes"));

  const [focus, setFocus] = useState<GeneratorFocus>(validGoal);
  const [durationOverride, setDurationMinutes] = useState<number | null>(
    Number.isFinite(paramMinutes) && paramMinutes >= 15 && paramMinutes <= 60
      ? paramMinutes
      : null
  );
  const [modeOverride, setMode] = useState<"home" | "gym" | null>(null);
  const durationMinutes = durationOverride ?? (activePrefs.sessionMinutes || 35);
  const mode = modeOverride ?? activePrefs.defaultMode;
  const [loading, setLoading] = useState(false);
  const [generated, setGenerated] = useState<ProgramTemplateDTO | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  async function handleGenerate() {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/sessions/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          focus,
          durationMinutes,
          mode,
          experienceLevel: trainingPrefs.experienceLevel,
          equipmentAccess: trainingPrefs.equipmentAccess,
          excludedJoints: trainingPrefs.excludedJoints,
        }),
      });
      const d = await res.json();
      if (!res.ok || !d?.program) {
        setErrorMsg(d?.error || "Could not generate a session with current filters.");
        return;
      }
      setGenerated(d.program);
      saveOnDemandProgram(d.program);
    } catch {
      setErrorMsg("Network error while generating session.");
    } finally {
      setLoading(false);
    }
  }

  function launchWorkout() {
    if (!generated) return;
    saveOnDemandProgram(generated);
    router.push(
      `/workout/ON_DEMAND?programKey=ondemand&week=1&mode=${mode}`
    );
  }

  const day = generated?.days?.[0];

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      <div>
        <h1 className="text-2xl font-black tracking-tight flex items-center gap-2">
          <Sparkles className="w-6 h-6 text-[#FF4D2D]" />
          On-Demand Express Workout Generator
        </h1>
        <p className="text-xs text-zinc-400 mt-1">
          Build an instant session from the 1,074-asset library matched to your{" "}
          <span className="text-zinc-200 font-semibold capitalize">
            {activePrefs.experienceLevel}
          </span>{" "}
          stage, {activePrefs.equipmentAccess.length} equipment items
          {activePrefs.excludedJoints.length > 0
            ? `, and ${activePrefs.excludedJoints.join("/")} protection`
            : ""}
          .
        </p>
      </div>

      {/* Controls */}
      <section className="rounded-2xl border border-zinc-800 bg-[#131318] p-5 space-y-5">
        <div className="space-y-2">
          <div className="text-xs font-bold uppercase tracking-wider text-zinc-400">
            1. Select Session Focus
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {FOCUS_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setFocus(opt.id)}
                className={`text-left rounded-xl border p-3 transition ${
                  focus === opt.id
                    ? "border-[#FF4D2D] bg-[#FF4D2D]/15"
                    : "border-zinc-800 bg-zinc-900/70 hover:border-zinc-700"
                }`}
              >
                <div className="text-sm font-bold text-white">{opt.label}</div>
                <div className="text-[11px] text-zinc-400 mt-0.5">{opt.desc}</div>
              </button>
            ))}
          </div>
        </div>

        <div className="grid sm:grid-cols-2 gap-4">
          <div className="space-y-2">
            <div className="text-xs font-bold uppercase tracking-wider text-zinc-400 flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-[#FF4D2D]" />
              2. Time Budget
            </div>
            <div className="grid grid-cols-4 gap-2">
              {[20, 30, 45, 60].map((min) => (
                <button
                  key={min}
                  type="button"
                  onClick={() => setDurationMinutes(min)}
                  className={`py-2.5 rounded-xl border text-xs font-black transition ${
                    durationMinutes === min
                      ? "border-[#FF4D2D] bg-[#FF4D2D]/20 text-white"
                      : "border-zinc-800 bg-zinc-900 text-zinc-400 hover:text-white"
                  }`}
                >
                  {min} min
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <div className="text-xs font-bold uppercase tracking-wider text-zinc-400 flex items-center gap-1.5">
              <Dumbbell className="w-3.5 h-3.5 text-lime-400" />
              3. Environment
            </div>
            <div className="grid grid-cols-2 gap-2">
              {(["home", "gym"] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setMode(m)}
                  className={`py-2.5 rounded-xl border text-xs font-black uppercase transition ${
                    mode === m
                      ? "border-lime-400/60 bg-lime-400/15 text-lime-200"
                      : "border-zinc-800 bg-zinc-900 text-zinc-400 hover:text-white"
                  }`}
                >
                  {m} Mode
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-zinc-800">
          <div className="flex items-center gap-1.5 text-[11px] text-zinc-400">
            <ShieldCheck className="w-4 h-4 text-lime-400" />
            <span>
              {activePrefs.excludedJoints.length > 0
                ? `Auto-filtering out ${activePrefs.excludedJoints.join(", ")} joint stress`
                : "All joint-safe & gear-matched exercises ready"}
            </span>
          </div>

          <button
            type="button"
            disabled={loading}
            onClick={handleGenerate}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#FF4D2D] hover:bg-[#ff6245] disabled:opacity-50 text-white text-xs font-black transition"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
            {loading ? "Building Session..." : generated ? "Shuffle New Session" : "Generate Session"}
          </button>
        </div>
      </section>

      {errorMsg && (
        <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-xs font-bold text-rose-200">
          {errorMsg}
        </div>
      )}

      {/* Preview Generated Session */}
      {day && (
        <section className="rounded-2xl border border-lime-400/40 bg-[#131318] p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="text-[11px] font-black uppercase tracking-wider text-lime-400">
                Ready to Train · {day.exercises.length} Exercises
              </div>
              <h2 className="text-xl font-black">{day.title}</h2>
              <p className="text-xs text-zinc-400">{day.muscleFocus}</p>
            </div>

            <button
              type="button"
              onClick={launchWorkout}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-lime-400 hover:bg-lime-300 text-zinc-950 text-xs font-black transition"
            >
              <Play className="w-4 h-4 fill-current" />
              Start Live Workout
            </button>
          </div>

          <div className="grid sm:grid-cols-2 gap-3">
            {day.exercises.map((ex, idx) => (
              <div
                key={ex.exerciseId}
                className="rounded-xl border border-zinc-800 bg-zinc-900/80 p-3 flex items-center gap-3"
              >
                <MediaPreview
                  url={ex.homeAssetUrl}
                  alt={ex.homeName}
                  mode="poster-hover"
                  className="w-16 h-16 shrink-0"
                />
                <div className="min-w-0">
                  <div className="text-xs font-black text-white truncate">
                    #{idx + 1} · {ex.homeName}
                  </div>
                  <div className="text-[11px] text-zinc-400 mt-0.5">
                    {ex.targetSets} × {ex.targetReps} · Rest {ex.restSeconds}s · RPE{" "}
                    {ex.targetRpe}
                  </div>
                  <div className="text-[10px] text-[#FF4D2D] font-bold mt-0.5">
                    {ex.bodyPart}
                    {ex.isFinisher ? " · Finisher" : ""}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

export default function GenerateWorkoutPage() {
  return (
    <Suspense
      fallback={
        <div className="py-12 text-center text-zinc-400 text-sm">
          Loading generator...
        </div>
      }
    >
      <GenerateWorkoutInner />
    </Suspense>
  );
}
