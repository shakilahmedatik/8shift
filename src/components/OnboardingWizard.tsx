"use client";

import React, { useState } from "react";
import {
  Sparkles,
  Check,
  ChevronRight,
  ChevronLeft,
  ShieldAlert,
  Dumbbell,
  Target,
  Layers,
  X,
} from "lucide-react";
import { useApp } from "@/context/AppContext";
import { recommendProgramKey, SYSTEM_PROGRAMS } from "@/lib/program-catalog";
import type { ExperienceLevel, TrainingGoal } from "@/models/UserProfile";

const GOALS: { id: TrainingGoal; title: string; desc: string }[] = [
  { id: "recomp", title: "Body Recomposition", desc: "Build lean muscle while dropping fat" },
  { id: "muscle", title: "Hypertrophy / Size", desc: "Maximize muscle volume and definition" },
  { id: "strength", title: "Strength & Power", desc: "Lift heavier on core compound moves" },
  { id: "fat_loss", title: "Fat Loss & Conditioning", desc: "High-output circuits and work capacity" },
  { id: "athletic", title: "Athletic Performance", desc: "Explosive power, carries, and core" },
  { id: "mobility", title: "Mobility & Joint Longevity", desc: "Controlled reps and pain-free range" },
];

const STAGES: { id: ExperienceLevel; title: string; desc: string }[] = [
  {
    id: "beginner",
    title: "Beginner (0–6 months)",
    desc: "Focus on clean form, steady RPE 6–7 effort, and foundational patterns.",
  },
  {
    id: "intermediate",
    title: "Intermediate (6 mo – 2 yrs)",
    desc: "Ready for progressive overload, 4–5 day splits, and supersets.",
  },
  {
    id: "advanced",
    title: "Advanced / Competitive (2+ yrs)",
    desc: "High volume, 3s eccentric tempo work, unilateral load, and custom splits.",
  },
];

const EQUIPMENT_PRESETS: {
  id: string;
  label: string;
  mode: "home" | "gym";
  items: string[];
}[] = [
  {
    id: "bw",
    label: "Bodyweight Only",
    mode: "home",
    items: ["bodyweight"],
  },
  {
    id: "home-db",
    label: "Home DB + Bands",
    mode: "home",
    items: ["bodyweight", "dumbbell", "band", "bench", "ab-wheel"],
  },
  {
    id: "home-garage",
    label: "Garage Barbell + Rack",
    mode: "gym",
    items: ["bodyweight", "dumbbell", "barbell", "bench", "pullup-bar", "kettlebell", "plate"],
  },
  {
    id: "full-gym",
    label: "Full Commercial Gym",
    mode: "gym",
    items: [
      "bodyweight",
      "dumbbell",
      "barbell",
      "cable",
      "machine",
      "smith-machine",
      "kettlebell",
      "band",
      "bench",
      "pullup-bar",
      "ab-wheel",
      "ball",
      "plate",
    ],
  },
];

const ALL_EQUIPMENT = [
  { id: "bodyweight", label: "Bodyweight" },
  { id: "dumbbell", label: "Dumbbells" },
  { id: "barbell", label: "Barbell" },
  { id: "bench", label: "Bench" },
  { id: "band", label: "Resistance Bands" },
  { id: "kettlebell", label: "Kettlebells" },
  { id: "pullup-bar", label: "Pull-Up / Dip Bar" },
  { id: "cable", label: "Cable Machine" },
  { id: "machine", label: "Gym Machines" },
  { id: "smith-machine", label: "Smith Machine" },
  { id: "ab-wheel", label: "Ab Wheel" },
  { id: "plate", label: "Weight Plates" },
];

const JOINTS = [
  { id: "knee", label: "Knees" },
  { id: "shoulder", label: "Shoulders" },
  { id: "lower_back", label: "Lower Back" },
  { id: "wrist", label: "Wrists" },
  { id: "elbow", label: "Elbows" },
  { id: "ankle", label: "Ankles" },
];

interface OnboardingWizardProps {
  onComplete?: () => void;
  onClose?: () => void;
  embedded?: boolean;
}

export function OnboardingWizard({
  onComplete,
  onClose,
  embedded = false,
}: OnboardingWizardProps) {
  const { trainingPrefs, updateTrainingPrefs } = useApp();

  const [step, setStep] = useState(1);
  const [goalOverride, setGoal] = useState<TrainingGoal | null>(null);
  const [stageOverride, setStage] = useState<ExperienceLevel | null>(null);
  const [daysOverride, setDaysPerWeek] = useState<number | null>(null);
  const [minutesOverride, setSessionMinutes] = useState<number | null>(null);
  const [equipmentOverride, setEquipment] = useState<string[] | null>(null);
  const [modeOverride, setDefaultMode] = useState<"home" | "gym" | null>(null);
  const [jointsOverride, setExcludedJoints] = useState<string[] | null>(null);
  const [saving, setSaving] = useState(false);

  const goal = goalOverride ?? trainingPrefs.trainingGoal;
  const stage = stageOverride ?? trainingPrefs.experienceLevel;
  const daysPerWeek = daysOverride ?? (trainingPrefs.daysPerWeek || 4);
  const sessionMinutes = minutesOverride ?? (trainingPrefs.sessionMinutes || 45);
  const equipment = equipmentOverride ?? trainingPrefs.equipmentAccess;
  const defaultMode = modeOverride ?? trainingPrefs.defaultMode;
  const excludedJoints = jointsOverride ?? trainingPrefs.excludedJoints;

  const recommendedKey = recommendProgramKey({
    trainingGoal: goal,
    experienceLevel: stage,
    equipmentAccess: equipment,
    daysPerWeek,
  });
  const recommendedProgram =
    SYSTEM_PROGRAMS.find((p) => p.key === recommendedKey) || SYSTEM_PROGRAMS[0];

  function toggleEquipment(id: string) {
    setEquipment((prev) => {
      const base = prev ?? trainingPrefs.equipmentAccess;
      return base.includes(id) ? base.filter((x) => x !== id) : [...base, id];
    });
  }

  function toggleJoint(id: string) {
    setExcludedJoints((prev) => {
      const base = prev ?? trainingPrefs.excludedJoints;
      return base.includes(id) ? base.filter((x) => x !== id) : [...base, id];
    });
  }

  async function handleFinish(activateRecommended: boolean) {
    setSaving(true);
    try {
      await updateTrainingPrefs({
        trainingGoal: goal,
        experienceLevel: stage,
        daysPerWeek,
        sessionMinutes,
        equipmentAccess: equipment.length ? equipment : ["bodyweight"],
        defaultMode,
        excludedJoints,
        onboardingCompleted: true,
        ...(activateRecommended ? { activeProgramKey: recommendedKey } : {}),
      });
      onComplete?.();
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      className={
        embedded
          ? "rounded-2xl border border-zinc-800 bg-[#131318] p-5 space-y-5"
          : "w-full max-w-xl rounded-3xl border border-zinc-800 bg-[#131318] p-6 space-y-5 shadow-2xl"
      }
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-3">
        <div>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#FF4D2D]/15 text-[#FF4D2D] border border-[#FF4D2D]/30">
            <Sparkles className="w-3 h-3" />
            Step {step} of 4 · Athlete Setup
          </span>
          <h2 className="text-xl font-black mt-2">
            {step === 1 && "What is your primary training focus?"}
            {step === 2 && "What stage of training are you in?"}
            {step === 3 && "What equipment do you have access to?"}
            {step === 4 && "Any sensitive joints to protect?"}
          </h2>
        </div>

        {onClose && (
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-zinc-800 text-zinc-400"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Step 1: Goal */}
      {step === 1 && (
        <div className="grid sm:grid-cols-2 gap-2.5">
          {GOALS.map((g) => (
            <button
              key={g.id}
              type="button"
              onClick={() => setGoal(g.id)}
              className={`text-left rounded-xl border p-3.5 transition ${
                goal === g.id
                  ? "border-[#FF4D2D] bg-[#FF4D2D]/15"
                  : "border-zinc-800 bg-zinc-900/70 hover:border-zinc-700"
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="font-bold text-sm flex items-center gap-1.5">
                  <Target className="w-3.5 h-3.5 text-[#FF4D2D]" />
                  {g.title}
                </span>
                {goal === g.id && <Check className="w-4 h-4 text-[#FF4D2D]" />}
              </div>
              <p className="text-xs text-zinc-400 mt-1">{g.desc}</p>
            </button>
          ))}
        </div>
      )}

      {/* Step 2: Stage + Weekly Schedule */}
      {step === 2 && (
        <div className="space-y-4">
          <div className="space-y-2.5">
            {STAGES.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setStage(s.id)}
                className={`w-full text-left rounded-xl border p-4 transition ${
                  stage === s.id
                    ? "border-[#FF4D2D] bg-[#FF4D2D]/15"
                    : "border-zinc-800 bg-zinc-900/70 hover:border-zinc-700"
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-bold text-sm flex items-center gap-1.5">
                    <Layers className="w-4 h-4 text-lime-400" />
                    {s.title}
                  </span>
                  {stage === s.id && <Check className="w-4 h-4 text-[#FF4D2D]" />}
                </div>
                <p className="text-xs text-zinc-400 mt-1">{s.desc}</p>
              </button>
            ))}
          </div>

          <div className="grid sm:grid-cols-2 gap-3 pt-1">
            <div className="space-y-1.5">
              <div className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                Training Days / Week
              </div>
              <div className="grid grid-cols-5 gap-1.5">
                {[2, 3, 4, 5, 6].map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => setDaysPerWeek(d)}
                    className={`py-2 rounded-xl border text-xs font-black transition ${
                      daysPerWeek === d
                        ? "border-[#FF4D2D] bg-[#FF4D2D]/20 text-white"
                        : "border-zinc-800 bg-zinc-900 text-zinc-400 hover:text-white"
                    }`}
                  >
                    {d}d
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                Session Duration
              </div>
              <div className="grid grid-cols-4 gap-1.5">
                {[20, 35, 45, 60].map((min) => (
                  <button
                    key={min}
                    type="button"
                    onClick={() => setSessionMinutes(min)}
                    className={`py-2 rounded-xl border text-xs font-black transition ${
                      sessionMinutes === min
                        ? "border-lime-400/60 bg-lime-400/15 text-lime-200"
                        : "border-zinc-800 bg-zinc-900 text-zinc-400 hover:text-white"
                    }`}
                  >
                    {min}m
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Step 3: Equipment */}
      {step === 3 && (
        <div className="space-y-4">
          <div className="space-y-1.5">
            <div className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
              Quick Presets
            </div>
            <div className="grid grid-cols-2 gap-2">
              {EQUIPMENT_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => {
                    setEquipment(preset.items);
                    setDefaultMode(preset.mode);
                  }}
                  className="rounded-xl border border-zinc-800 bg-zinc-900/80 hover:border-zinc-600 px-3 py-2 text-left text-xs font-bold"
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
              Select Individual Gear ({equipment.length} selected)
            </div>
            <div className="flex flex-wrap gap-2">
              {ALL_EQUIPMENT.map((item) => {
                const active = equipment.includes(item.id);
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => toggleEquipment(item.id)}
                    className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition ${
                      active
                        ? "bg-lime-400/20 border-lime-400/50 text-lime-200"
                        : "bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-white"
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Step 4: Joint Exclusions & Recommended Track */}
      {step === 4 && (
        <div className="space-y-4">
          <div className="space-y-2">
            <div className="text-xs text-zinc-400 flex items-center gap-1.5">
              <ShieldAlert className="w-4 h-4 text-amber-400 shrink-0" />
              <span>
                Flagged joints highlight cautions and prioritize joint-safe Smart Swaps during workouts.
              </span>
            </div>
            <div className="flex flex-wrap gap-2">
              {JOINTS.map((j) => {
                const flagged = excludedJoints.includes(j.id);
                return (
                  <button
                    key={j.id}
                    type="button"
                    onClick={() => toggleJoint(j.id)}
                    className={`px-3 py-1.5 rounded-full text-xs font-bold border transition ${
                      flagged
                        ? "bg-amber-500/20 border-amber-500/50 text-amber-200"
                        : "bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-white"
                    }`}
                  >
                    {flagged ? `Protect ${j.label}` : j.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="rounded-2xl border border-[#FF4D2D]/40 bg-[#FF4D2D]/10 p-4 space-y-1.5">
            <div className="text-[11px] font-black uppercase tracking-wider text-[#FF4D2D] flex items-center gap-1.5">
              <Dumbbell className="w-3.5 h-3.5" />
              Recommended Track For You
            </div>
            <div className="text-base font-black text-white">
              {recommendedProgram.name}
            </div>
            <p className="text-xs text-zinc-300">{recommendedProgram.description}</p>
            <div className="text-[11px] text-zinc-400 pt-1">
              {recommendedProgram.daysPerWeek} days/wk · {recommendedProgram.weeks} weeks ·{" "}
              <span className="capitalize">{recommendedProgram.difficulty}</span>
            </div>
          </div>
        </div>
      )}

      {/* Footer Nav */}
      <div className="flex items-center justify-between gap-2 pt-2 border-t border-zinc-800">
        {step > 1 ? (
          <button
            type="button"
            onClick={() => setStep((s) => s - 1)}
            className="inline-flex items-center gap-1 px-4 py-2 rounded-xl border border-zinc-700 bg-zinc-900 text-xs font-bold"
          >
            <ChevronLeft className="w-4 h-4" />
            Back
          </button>
        ) : (
          <div />
        )}

        {step < 4 ? (
          <button
            type="button"
            onClick={() => setStep((s) => s + 1)}
            className="inline-flex items-center gap-1 px-5 py-2.5 rounded-xl bg-[#FF4D2D] hover:bg-[#ff6245] text-white text-xs font-black transition"
          >
            Next
            <ChevronRight className="w-4 h-4" />
          </button>
        ) : (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={saving}
              onClick={() => handleFinish(false)}
              className="px-4 py-2.5 rounded-xl border border-zinc-700 bg-zinc-900 text-xs font-bold"
            >
              Save Profile Only
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => handleFinish(true)}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-[#FF4D2D] hover:bg-[#ff6245] text-white text-xs font-black transition"
            >
              <Check className="w-4 h-4" />
              {saving ? "Saving..." : "Save & Activate Track"}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
