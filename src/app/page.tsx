"use client";

import React, { useEffect, useState, useMemo, useSyncExternalStore } from "react";
import Link from "next/link";
import {
  Flame,
  Play,
  CheckCircle2,
  AlertTriangle,
  Sparkles,
  Home as HomeIcon,
  Building2,
  ChevronRight,
  Droplets,
  Moon,
  Utensils,
  Wheat,
  Layers,
  Sliders,
} from "lucide-react";
import { useApp } from "@/context/AppContext";
import { getPhaseForWeek } from "@/lib/program-data";
import { LandingPage } from "@/components/LandingPage";
import { OnboardingWizard } from "@/components/OnboardingWizard";

interface SessionSummary {
  programKey?: string;
  cycleNumber?: number;
  week: number;
  dayId: string;
  completed: boolean;
  sessionDate: string;
}

interface TwoForTwoAlert {
  exerciseId: string;
  exerciseName: string;
}

export default function DashboardPage() {
  const {
    firebaseUser,
    authLoading,
    profile,
    trainingPrefs,
    authFetch,
    activeProgram,
    programDays,
    updateProfile,
  } = useApp();

  const [sessions, setSessions] = useState<SessionSummary[]>([]);
  const [alerts, setAlerts] = useState<TwoForTwoAlert[]>([]);
  const [showOnboarding, setShowOnboarding] = useState(false);

  const isClient = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false
  );

  const activeProgramKey = trainingPrefs.activeProgramKey || "transform8";

  useEffect(() => {
    if (!firebaseUser) return;
    let active = true;
    authFetch(`/api/sessions?programKey=${encodeURIComponent(activeProgramKey)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!active || !data) return;
        setSessions(data.sessions || []);
        setAlerts(data.twoForTwoAlerts || []);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [firebaseUser, authFetch, activeProgramKey]);

  const totalWeeks = activeProgram?.weeks || 8;

  const currentWeek = useMemo(() => {
    if (!profile?.startDate || !isClient) return 1;
    const start = new Date(profile.startDate + "T00:00:00");
    const diffDays = Math.floor((Date.now() - start.getTime()) / 86400000);
    const week = Math.floor(diffDays / 7) + 1;
    return Math.max(1, Math.min(totalWeeks, week));
  }, [profile?.startDate, isClient, totalWeeks]);

  const phase = getPhaseForWeek(currentWeek);
  const mode = profile?.defaultMode || "home";
  const currentCycle = profile?.currentCycle || 1;
  const isTransform8 = activeProgramKey.startsWith("transform8");

  const cycleSessions = sessions.filter(
    (s) =>
      (s.programKey || "transform8") === activeProgramKey &&
      (s.cycleNumber || 1) === currentCycle
  );
  const completedCount = cycleSessions.filter((s) => s.completed).length;
  const totalWorkouts = totalWeeks * Math.max(1, programDays.length);

  const nextDayId = useMemo<string>(() => {
    if (programDays.length === 0) return "A";
    const doneThisWeek = new Set(
      cycleSessions
        .filter((s) => s.week === currentWeek && s.completed)
        .map((s) => s.dayId)
    );
    return (
      programDays.find((d) => !doneThisWeek.has(d.dayId))?.dayId ||
      programDays[0].dayId
    );
  }, [cycleSessions, currentWeek, programDays]);

  const nextDay = programDays.find((d) => d.dayId === nextDayId);

  if (authLoading) {
    return (
      <div className="space-y-4 py-4">
        <div className="h-44 rounded-2xl bg-zinc-900 animate-pulse border border-zinc-800" />
        <div className="h-32 rounded-2xl bg-zinc-900 animate-pulse border border-zinc-800" />
      </div>
    );
  }

  if (!firebaseUser) {
    return <LandingPage />;
  }

  return (
    <div className="space-y-5">
      {/* First-Time Onboarding Prompt */}
      {!profile?.onboardingCompleted && (
        <section className="rounded-2xl border border-[#FF4D2D]/40 bg-[#FF4D2D]/10 p-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-xs font-black uppercase tracking-wider text-[#FF4D2D] flex items-center gap-1.5">
              <Sliders className="w-3.5 h-3.5" />
              Personalize Your Training Setup
            </div>
            <p className="text-xs text-zinc-200 mt-1">
              Set your goal, training stage (Beginner → Advanced), available equipment, and joint protections for Smart Swaps &amp; track matching.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowOnboarding(true)}
            className="px-4 py-2 rounded-xl bg-[#FF4D2D] hover:bg-[#ff6245] text-white text-xs font-black shrink-0"
          >
            Run 30-Sec Setup
          </button>
        </section>
      )}

      {/* Hero Banner */}
      <section className="relative overflow-hidden rounded-2xl border border-zinc-800 bg-gradient-to-br from-[#16161C] via-[#111116] to-[#1D1210] p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase tracking-wider bg-lime-400/15 text-lime-300 border border-lime-400/30">
                <Sparkles className="w-3 h-3" />
                {currentCycle > 1 ? `Cycle ${currentCycle} · ` : ""}Week {currentWeek} /{" "}
                {totalWeeks}
                {isTransform8 ? ` · ${phase.code} · ${phase.name}` : ""}
              </span>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-zinc-800 text-zinc-300 capitalize">
                {trainingPrefs.experienceLevel} · {activeProgram?.trackCategory || "training"}
              </span>
            </div>
            <h1 className="mt-2 text-2xl sm:text-3xl font-black tracking-tight">
              {activeProgram?.name || "TRANSFORM8 Classic"}
            </h1>
            <div className="mt-1.5 flex flex-wrap items-center gap-3 text-xs">
              <Link
                href="/programs"
                className="text-[#FF4D2D] font-bold hover:underline inline-flex items-center gap-1"
              >
                <Layers className="w-3.5 h-3.5" />
                Switch Track / Custom Split
              </Link>
              <Link
                href="/setup"
                className="text-zinc-400 hover:text-white inline-flex items-center gap-1"
              >
                <Sliders className="w-3.5 h-3.5" />
                Equipment &amp; Joint Setup
              </Link>
            </div>
          </div>

          {/* Progress Pill */}
          <div className="rounded-xl bg-zinc-900/90 border border-zinc-800 px-3.5 py-2 text-right">
            <div className="text-[11px] text-zinc-400 uppercase font-semibold">
              Workouts Done
            </div>
            <div className="text-xl font-black text-white">
              {completedCount}{" "}
              <span className="text-xs font-medium text-zinc-500">
                / {totalWorkouts}
              </span>
            </div>
          </div>
        </div>

        {/* Phase Targets Strip */}
        <div className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-2">
          <div className="rounded-xl bg-zinc-900/80 border border-zinc-800/80 p-2.5">
            <div className="text-[11px] text-zinc-400">Sets</div>
            <div className="text-base font-bold">
              {isTransform8 && currentWeek === 8
                ? `${Math.ceil(phase.sets / 2)} (Taper)`
                : phase.sets}
            </div>
          </div>
          <div className="rounded-xl bg-zinc-900/80 border border-zinc-800/80 p-2.5">
            <div className="text-[11px] text-zinc-400">Reps</div>
            <div className="text-base font-bold">{phase.reps}</div>
          </div>
          <div className="rounded-xl bg-zinc-900/80 border border-zinc-800/80 p-2.5">
            <div className="text-[11px] text-zinc-400">Rest</div>
            <div className="text-base font-bold">{phase.restLabel}</div>
          </div>
          <div className="rounded-xl bg-zinc-900/80 border border-zinc-800/80 p-2.5">
            <div className="text-[11px] text-zinc-400">RPE</div>
            <div className="text-base font-bold text-[#FF4D2D]">RPE {phase.rpe}</div>
          </div>
        </div>

        <p className="mt-3 text-xs text-zinc-300 leading-relaxed">
          {isTransform8
            ? phase.note
            : activeProgram?.description || phase.note}
        </p>

        {currentWeek >= totalWeeks && (
          <div className="mt-3 rounded-xl bg-lime-400/10 border border-lime-400/30 px-3 py-2 text-xs font-semibold text-lime-300 flex flex-wrap items-center justify-between gap-2">
            <span>
              FINAL WEEK ({totalWeeks}/{totalWeeks}): Taper &amp; Retest —{" "}
              <Link href="/progress" className="underline">
                Open Retest Form
              </Link>
            </span>
            <button
              type="button"
              onClick={() =>
                updateProfile({
                  currentCycle: currentCycle + 1,
                  startDate: new Date().toISOString().slice(0, 10),
                })
              }
              className="px-3 py-1 rounded-lg bg-lime-400 text-zinc-950 font-black text-[11px]"
            >
              Start Cycle {currentCycle + 1}
            </button>
          </div>
        )}
      </section>

      {/* 2-for-2 Progression Alerts */}
      {alerts.length > 0 && (
        <section className="rounded-2xl border border-amber-500/40 bg-amber-500/10 p-4">
          <div className="flex items-center gap-2 text-amber-300 font-bold text-sm">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>2-for-2 Rule Triggered: Ready to increase weight or difficulty!</span>
          </div>
          <div className="mt-2 flex flex-wrap gap-2">
            {alerts.map((a) => (
              <span
                key={a.exerciseId}
                className="px-2.5 py-1 rounded-lg bg-amber-500/20 text-amber-200 text-xs font-semibold"
              >
                {a.exerciseName} (+weight / harder variation)
              </span>
            ))}
          </div>
        </section>
      )}

      {/* Next Up Workout Card */}
      {nextDay && (
        <section className="rounded-2xl border border-zinc-800 bg-[#131318] p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#FF4D2D]">
                <Flame className="w-4 h-4" />
                <span>Up Next · {nextDay.code}</span>
              </div>
              <h2 className="mt-1 text-xl font-extrabold">{nextDay.title}</h2>
              <p className="text-xs text-zinc-400">
                {nextDay.muscleFocus} · {nextDay.exercises.length} exercises
              </p>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={() =>
                  updateProfile({ defaultMode: mode === "home" ? "gym" : "home" })
                }
                className="flex items-center gap-1.5 px-3 py-2 rounded-xl border border-zinc-700 bg-zinc-900 text-xs font-semibold"
              >
                {mode === "home" ? (
                  <>
                    <HomeIcon className="w-3.5 h-3.5 text-lime-400" />
                    Home
                  </>
                ) : (
                  <>
                    <Building2 className="w-3.5 h-3.5 text-[#FF4D2D]" />
                    Gym
                  </>
                )}
              </button>

              <Link
                href={`/workout/${encodeURIComponent(
                  nextDay.dayId
                )}?week=${currentWeek}&mode=${mode}&programKey=${encodeURIComponent(
                  activeProgramKey
                )}`}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#FF4D2D] hover:bg-[#ff6245] text-white text-sm font-bold shadow-lg shadow-[#FF4D2D]/20 transition"
              >
                <Play className="w-4 h-4 fill-current" />
                Start Workout
              </Link>
            </div>
          </div>
        </section>
      )}

      {/* Training Days */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold uppercase tracking-wider text-zinc-400">
            Week {currentWeek} Training Days ({programDays.length}-Day Split)
          </h3>
          <Link
            href="/calendar"
            className="text-xs font-semibold text-[#FF4D2D] hover:underline flex items-center gap-0.5"
          >
            Full {totalWeeks}-Week Plan
            <ChevronRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        <div className="grid sm:grid-cols-2 gap-3">
          {programDays.map((day) => {
            const isDone = cycleSessions.some(
              (s) => s.week === currentWeek && s.dayId === day.dayId && s.completed
            );
            return (
              <Link
                key={day.dayId}
                href={`/workout/${encodeURIComponent(
                  day.dayId
                )}?week=${currentWeek}&mode=${mode}&programKey=${encodeURIComponent(
                  activeProgramKey
                )}`}
                className="group rounded-2xl border border-zinc-800 bg-[#131318] hover:border-zinc-600 p-4 transition flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="inline-flex px-2 h-6 items-center justify-center rounded-md bg-zinc-800 text-[11px] font-black text-white group-hover:bg-[#FF4D2D] transition shrink-0">
                      {day.dayId}
                    </span>
                    <span className="font-bold text-sm truncate">{day.title}</span>
                    {isDone && (
                      <CheckCircle2 className="w-4 h-4 text-lime-400 shrink-0" />
                    )}
                  </div>
                  <p className="mt-1 text-xs text-zinc-400 truncate">
                    {day.muscleFocus}
                  </p>
                </div>
                <ChevronRight className="w-4 h-4 text-zinc-500 group-hover:text-white transition shrink-0" />
              </Link>
            );
          })}
        </div>
      </section>

      {/* Nutrition & Recovery Rules */}
      <section className="rounded-2xl border border-zinc-800 bg-[#131318] p-4 space-y-3">
        <h3 className="text-sm font-bold uppercase tracking-wider text-zinc-400">
          Nutrition &amp; Recovery Rules
        </h3>
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-2.5 text-xs">
          <div className="rounded-xl bg-zinc-900/70 border border-zinc-800/80 p-3 flex gap-2.5">
            <Utensils className="w-4 h-4 text-[#FF4D2D] shrink-0 mt-0.5" />
            <div>
              <div className="font-bold text-zinc-100">Protein First</div>
              <p className="text-zinc-400 mt-0.5">
                Aim for a palm-sized protein source (eggs, fish, chicken, lentils, paneer) at every meal.
              </p>
            </div>
          </div>
          <div className="rounded-xl bg-zinc-900/70 border border-zinc-800/80 p-3 flex gap-2.5">
            <Wheat className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
            <div>
              <div className="font-bold text-zinc-100">Portion Carbs, Don&apos;t Starve</div>
              <p className="text-zinc-400 mt-0.5">
                Rice and carbs aren&apos;t the enemy — portion them around training so your lifts stay strong.
              </p>
            </div>
          </div>
          <div className="rounded-xl bg-zinc-900/70 border border-zinc-800/80 p-3 flex gap-2.5">
            <Droplets className="w-4 h-4 text-sky-400 shrink-0 mt-0.5" />
            <div>
              <div className="font-bold text-zinc-100">Water Before Hunger</div>
              <p className="text-zinc-400 mt-0.5">
                Afternoon hunger is often dehydration. Drink water first, snack second.
              </p>
            </div>
          </div>
          <div className="rounded-xl bg-zinc-900/70 border border-zinc-800/80 p-3 flex gap-2.5">
            <Moon className="w-4 h-4 text-lime-400 shrink-0 mt-0.5" />
            <div>
              <div className="font-bold text-zinc-100">Protect 7+ Hours Sleep</div>
              <p className="text-zinc-400 mt-0.5">
                Muscle repair happens during sleep. Never stack missed workouts back-to-back.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Onboarding Modal */}
      {showOnboarding && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <OnboardingWizard
            onComplete={() => setShowOnboarding(false)}
            onClose={() => setShowOnboarding(false)}
          />
        </div>
      )}
    </div>
  );
}
