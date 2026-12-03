"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Sliders,
  CheckCircle2,
  ArrowRight,
  RotateCcw,
  Trash2,
  AlertTriangle,
} from "lucide-react";
import { useApp } from "@/context/AppContext";
import { OnboardingWizard } from "@/components/OnboardingWizard";
import { clearAllWorkoutHistoryLocal } from "@/lib/offline-store";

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
  const router = useRouter();
  const {
    firebaseUser,
    trainingPrefs,
    activeProgram,
    weightUnit,
    setWeightUnit,
    authFetch,
    setProfileState,
    logout,
  } = useApp();

  const [savedNotice, setSavedNotice] = useState(false);

  // Reset history state
  const [includeMeasurements, setIncludeMeasurements] = useState(false);
  const [includeHabits, setIncludeHabits] = useState(false);
  const [includeBenchmarks, setIncludeBenchmarks] = useState(false);
  const [confirmingReset, setConfirmingReset] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [resetNotice, setResetNotice] = useState<string | null>(null);
  const [dangerError, setDangerError] = useState<string | null>(null);

  // Account deletion state
  const [deleteConfirmText, setDeleteConfirmText] = useState("");
  const [deletingAccount, setDeletingAccount] = useState(false);

  async function handleResetHistory() {
    setResetting(true);
    setDangerError(null);
    setResetNotice(null);
    try {
      if (firebaseUser) {
        const res = await authFetch("/api/profile/reset", {
          method: "POST",
          body: JSON.stringify({
            includeMeasurements,
            includeHabits,
            includeBenchmarks,
          }),
        });
        if (!res.ok) {
          const err = await res.json().catch(() => ({}));
          setDangerError(err.error || "Failed to reset workout history");
          return;
        }
        const data = await res.json();
        if (data.user) {
          setProfileState(data.user);
        }
      }

      clearAllWorkoutHistoryLocal({
        includeMeasurements,
        includeHabits,
      });

      setConfirmingReset(false);
      setResetNotice(
        firebaseUser
          ? "Workout history, cycle, schedule overrides, and local drafts have been reset."
          : "Local guest workout history and drafts have been cleared."
      );
    } finally {
      setResetting(false);
    }
  }

  async function handleDeleteAccount() {
    if (!firebaseUser || deleteConfirmText.trim().toUpperCase() !== "DELETE") return;
    setDeletingAccount(true);
    setDangerError(null);
    try {
      const res = await authFetch("/api/profile", { method: "DELETE" });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        setDangerError(err.error || "Failed to delete account");
        return;
      }
      clearAllWorkoutHistoryLocal({
        includeMeasurements: true,
        includeHabits: true,
        includeAll: true,
      });
      await logout();
      router.replace("/");
    } finally {
      setDeletingAccount(false);
    }
  }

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

      <OnboardingWizard embedded onComplete={() => setSavedNotice(true)} />

      {/* Data & Account Management */}
      <section className="rounded-2xl border border-rose-500/30 bg-[#131318] p-5 space-y-5">
        <div>
          <h2 className="text-base font-black text-rose-300 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-rose-400" />
            Data Reset &amp; Account Controls
          </h2>
          <p className="text-xs text-zinc-400 mt-1">
            Start a fresh training cycle by resetting your workout history, or permanently delete your account.
          </p>
        </div>

        {resetNotice && (
          <div className="rounded-xl border border-lime-400/40 bg-lime-400/10 px-3.5 py-2.5 text-xs font-semibold text-lime-300">
            {resetNotice}
          </div>
        )}

        {dangerError && (
          <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-3.5 py-2.5 text-xs font-semibold text-rose-300">
            {dangerError}
          </div>
        )}

        {/* Tiered Reset Workout History */}
        <div className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-4 space-y-3">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-white flex items-center gap-1.5">
                <RotateCcw className="w-4 h-4 text-amber-400" />
                Reset Workout History
              </h3>
              <p className="text-[11px] text-zinc-400 mt-0.5">
                Clears all logged workout sessions, resets your cycle to Week 1 / Cycle 1, resets calendar overrides, and wipes local drafts. Your custom programs and preferences stay intact.
              </p>
            </div>
          </div>

          <div className="grid sm:grid-cols-3 gap-2 pt-1 text-xs">
            <label className="flex items-center gap-2 rounded-lg border border-zinc-800 bg-zinc-950/70 px-3 py-2 cursor-pointer">
              <input
                type="checkbox"
                checked={includeMeasurements}
                onChange={(e) => setIncludeMeasurements(e.target.checked)}
                className="accent-[#FF4D2D]"
              />
              <span className="text-zinc-300">Also clear Measurements</span>
            </label>
            <label className="flex items-center gap-2 rounded-lg border border-zinc-800 bg-zinc-950/70 px-3 py-2 cursor-pointer">
              <input
                type="checkbox"
                checked={includeHabits}
                onChange={(e) => setIncludeHabits(e.target.checked)}
                className="accent-[#FF4D2D]"
              />
              <span className="text-zinc-300">Also clear Daily Habits</span>
            </label>
            {firebaseUser && (
              <label className="flex items-center gap-2 rounded-lg border border-zinc-800 bg-zinc-950/70 px-3 py-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={includeBenchmarks}
                  onChange={(e) => setIncludeBenchmarks(e.target.checked)}
                  className="accent-[#FF4D2D]"
                />
                <span className="text-zinc-300">Also clear Benchmarks</span>
              </label>
            )}
          </div>

          {!confirmingReset ? (
            <button
              type="button"
              onClick={() => setConfirmingReset(true)}
              className="px-4 py-2 rounded-xl border border-amber-500/40 bg-amber-500/10 hover:bg-amber-500/20 text-amber-200 text-xs font-bold"
            >
              Reset Workout History...
            </button>
          ) : (
            <div className="flex flex-wrap items-center gap-2 rounded-xl border border-rose-500/40 bg-rose-500/10 p-3">
              <span className="text-xs font-semibold text-rose-200">
                This action cannot be undone. Confirm reset?
              </span>
              <button
                type="button"
                disabled={resetting}
                onClick={handleResetHistory}
                className="px-3.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold disabled:opacity-50"
              >
                {resetting ? "Resetting..." : "Confirm Reset"}
              </button>
              <button
                type="button"
                onClick={() => setConfirmingReset(false)}
                className="px-3 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs font-semibold"
              >
                Cancel
              </button>
            </div>
          )}
        </div>

        {/* Delete Account */}
        {firebaseUser && (
          <div className="rounded-xl border border-rose-500/30 bg-rose-500/5 p-4 space-y-3">
            <div>
              <h3 className="text-sm font-bold text-rose-200 flex items-center gap-1.5">
                <Trash2 className="w-4 h-4 text-rose-400" />
                Delete My Account
              </h3>
              <p className="text-[11px] text-zinc-400 mt-0.5">
                Permanently deletes your profile, all workout logs, habits, measurements, benchmarks, custom programs, and authentication record. Type <code className="text-rose-300 font-bold">DELETE</code> below to confirm.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                value={deleteConfirmText}
                onChange={(e) => setDeleteConfirmText(e.target.value)}
                placeholder='Type "DELETE" to confirm'
                className="rounded-xl bg-zinc-950 border border-zinc-800 px-3 py-2 text-xs text-white w-48"
              />
              <button
                type="button"
                disabled={
                  deletingAccount || deleteConfirmText.trim().toUpperCase() !== "DELETE"
                }
                onClick={handleDeleteAccount}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 disabled:opacity-40 text-white text-xs font-black flex items-center gap-1.5"
              >
                <Trash2 className="w-3.5 h-3.5" />
                {deletingAccount ? "Deleting Account..." : "Delete Account Permanently"}
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
