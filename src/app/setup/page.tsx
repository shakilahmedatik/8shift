"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Sliders, CheckCircle2, ArrowRight } from "lucide-react";
import { useApp } from "@/context/AppContext";
import { OnboardingWizard } from "@/components/OnboardingWizard";

const PROGRAM_KEY_LABELS: Record<string, string> = {
  transform8: "TRANSFORM8 Classic",
  "transform8-beginner": "TRANSFORM8 Foundations",
  "transform8-advanced": "TRANSFORM8 Athletic Peak",
  "fullbody-3": "Full Body Fundamentals (3-Day)",
  "upper-lower-4": "Upper / Lower Strength & Hypertrophy (4-Day)",
  "ppl-5": "Push / Pull / Legs (5-Day)",
  "calisthenics-4": "Calisthenics Mastery (4-Day)",
  "conditioning-4": "Metabolic Conditioning & Shred (4-Day)",
  "mobility-3": "Mobility & Joint Longevity (3-Day)",
};

export default function SetupPage() {
  const { trainingPrefs, activeProgram, weightUnit, setWeightUnit } = useApp();
  const [savedNotice, setSavedNotice] = useState(false);

  return (
    <div className="space-y-6 max-w-3xl mx-auto">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-black tracking-tight flex items-center gap-2">
            <Sliders className="w-6 h-6 text-[#FF4D2D]" />
            Athlete Profile &amp; Training Setup
          </h1>
          <p className="text-xs text-zinc-400 mt-1">
            Personalize your training stage, equipment inventory, and joint protections for Smart Swaps.
          </p>
        </div>

        <div className="flex items-center gap-2 rounded-xl border border-zinc-800 bg-[#131318] px-3 py-2 text-xs">
          <span className="text-zinc-400 font-semibold">Weight Unit:</span>
          <button
            type="button"
            onClick={() => setWeightUnit(weightUnit === "kg" ? "lbs" : "kg")}
            className="px-2.5 py-1 rounded-lg bg-zinc-900 border border-zinc-700 font-black uppercase"
          >
            {weightUnit}
          </button>
        </div>
      </div>

      {/* Current Summary Strip */}
      <div className="rounded-2xl border border-zinc-800 bg-[#131318] p-4 grid sm:grid-cols-3 gap-3 text-xs">
        <div>
          <div className="text-zinc-400">Active Program</div>
          <div className="font-black text-white mt-0.5">
            {activeProgram?.name ||
              PROGRAM_KEY_LABELS[trainingPrefs.activeProgramKey] ||
              trainingPrefs.activeProgramKey}
          </div>
        </div>
        <div>
          <div className="text-zinc-400">Stage &amp; Mode</div>
          <div className="font-bold text-lime-400 capitalize mt-0.5">
            {trainingPrefs.experienceLevel} · {trainingPrefs.defaultMode}
          </div>
        </div>
        <div>
          <div className="text-zinc-400">Protected Joints</div>
          <div className="font-bold text-amber-300 capitalize mt-0.5">
            {trainingPrefs.excludedJoints.length > 0
              ? trainingPrefs.excludedJoints.join(", ")
              : "None flagged"}
          </div>
        </div>
      </div>

      {savedNotice && (
        <div className="rounded-xl border border-lime-400/40 bg-lime-400/10 px-4 py-3 text-xs font-bold text-lime-300 flex items-center justify-between gap-3">
          <span className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4" />
            Training profile updated! Smart Swaps and program recommendations are synced.
          </span>
          <Link href="/" className="inline-flex items-center gap-1 underline">
            Go to Dashboard <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      )}

      <OnboardingWizard
        embedded
        onComplete={() => setSavedNotice(true)}
      />
    </div>
  );
}
