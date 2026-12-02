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
  Layers,
  Sliders,
  BookOpen,
  Zap,
  Download,
  ShieldAlert,
} from "lucide-react";
import { useApp } from "@/context/AppContext";
import { getPhaseForWeek } from "@/lib/program-data";
import { LandingPage } from "@/components/LandingPage";
import { OnboardingWizard } from "@/components/OnboardingWizard";
import { DailyHabitsCard } from "@/components/DailyHabitsCard";
import {
  computeProAnalytics,
  type AnalyticsSessionInput,
} from "@/lib/analytics";
import { cacheUrlsOffline, type GuestHabitEntry } from "@/lib/offline-store";

interface SessionSummary extends AnalyticsSessionInput {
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
  topWeightKg?: number;
  suggestedWeightKg?: number;
  topReps?: number;
  suggestedReps?: number;
  progressionNote?: string;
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
  const [habits, setHabits] = useState<GuestHabitEntry[]>([]);
  const [alerts, setAlerts] = useState<TwoForTwoAlert[]>([]);
  const [showOnboarding, setShowOnboarding] = useState(false);
  const [nowMs, setNowMs] = useState(0);
  const [offlineStatus, setOfflineStatus] = useState<string | null>(null);

  const isClient = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false
  );

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) setNowMs(Date.now());
    });
    return () => {
      active = false;
    };
  }, []);

  const activeProgramKey = trainingPrefs.activeProgramKey || "transform8";

  useEffect(() => {
    if (!firebaseUser) return;
    let active = true;
    Promise.all([
      authFetch(`/api/sessions?programKey=${encodeURIComponent(activeProgramKey)}`).then(
        (r) => (r.ok ? r.json() : null)
      ),
      authFetch("/api/habits?days=7").then((r) => (r.ok ? r.json() : null)),
    ])
      .then(([sessData, habitData]) => {
        if (!active) return;
        if (sessData) {
          setSessions(sessData.sessions || []);
          setAlerts(sessData.twoForTwoAlerts || []);
        }
        if (habitData?.habits) {
          setHabits(habitData.habits);
        }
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

  const readinessAlert = useMemo(() => {
    if (!nowMs || (sessions.length === 0 && habits.length === 0)) return null;
    return computeProAnalytics({
      sessions,
      experienceLevel: trainingPrefs.experienceLevel,
      programDays,
      habits,
      nowMs,
    }).readinessAlert;
  }, [nowMs, sessions, trainingPrefs.experienceLevel, programDays, habits]);

  async function handleDownloadTrackOffline() {
    const urls: string[] = [`/api/program?key=${encodeURIComponent(activeProgramKey)}`];
    for (const d of programDays) {
      for (const e of d.exercises) {
        if (e.homeAssetUrl) urls.push(e.homeAssetUrl);
        if (e.gymAssetUrl) urls.push(e.gymAssetUrl);
      }
    }
    const count = await cacheUrlsOffline(urls);
    setOfflineStatus(
      count > 0
        ? `Cached ${count} track demos for offline gym use!`
        : "Offline cache will activate once PWA Service Worker is ready."
    );
  }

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
              <Link
                href="/programs?tab=guide"
                className="text-zinc-400 hover:text-white inline-flex items-center gap-1"
              >
                <BookOpen className="w-3.5 h-3.5" />
                Training Guide
              </Link>
              <Link
                href="/programs?tab=express"
                className="text-lime-400 font-semibold hover:underline inline-flex items-center gap-1"
              >
                <Zap className="w-3.5 h-3.5" />
                Quick Session
              </Link>
              <button
                type="button"
                onClick={handleDownloadTrackOffline}
                className="text-zinc-400 hover:text-lime-300 inline-flex items-center gap-1"
              >
                <Download className="w-3.5 h-3.5" />
                Download Track Offline
              </button>
            </div>
            {offlineStatus && (
              <p className="mt-1.5 text-[11px] font-semibold text-lime-300">
                {offlineStatus}
              </p>
            )}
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

        {/* Phase / Track Summary Strip */}
        {isTransform8 ? (
          <div className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-2">
            <div className="rounded-xl bg-zinc-900/80 border border-zinc-800/80 p-2.5">
              <div className="text-[11px] text-zinc-400">Sets</div>
              <div className="text-base font-bold">
                {currentWeek === 8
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
        ) : (
          <div className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-2">
            <div className="rounded-xl bg-zinc-900/80 border border-zinc-800/80 p-2.5">
              <div className="text-[11px] text-zinc-400">Frequency</div>
              <div className="text-base font-bold">{programDays.length} days / wk</div>
            </div>
            <div className="rounded-xl bg-zinc-900/80 border border-zinc-800/80 p-2.5">
              <div className="text-[11px] text-zinc-400">Cycle</div>
              <div className="text-base font-bold">{totalWeeks} weeks</div>
            </div>
            <div className="rounded-xl bg-zinc-900/80 border border-zinc-800/80 p-2.5">
              <div className="text-[11px] text-zinc-400">Session Target</div>
              <div className="text-base font-bold">
                {trainingPrefs.sessionMinutes || 45} min
              </div>
            </div>
            <div className="rounded-xl bg-zinc-900/80 border border-zinc-800/80 p-2.5">
              <div className="text-[11px] text-zinc-400">Player Mode</div>
              <div className="text-base font-bold text-lime-300 capitalize">
                {trainingPrefs.experienceLevel}
              </div>
            </div>
          </div>
        )}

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

      {/* Readiness / MRV Deload Nudge */}
      {readinessAlert && readinessAlert.level !== "optimal" && (
        <section
          className={`rounded-2xl border p-4 flex flex-wrap items-center justify-between gap-3 ${
            readinessAlert.level === "deload"
              ? "border-rose-500/40 bg-rose-500/10"
              : "border-amber-500/40 bg-amber-500/10"
          }`}
        >
          <div>
            <div
              className={`flex items-center gap-2 font-bold text-sm ${
                readinessAlert.level === "deload" ? "text-rose-300" : "text-amber-300"
              }`}
            >
              <ShieldAlert className="w-4 h-4 shrink-0" />
              <span>{readinessAlert.title}</span>
            </div>
            <p className="text-xs text-zinc-200 mt-1">{readinessAlert.detail}</p>
            {readinessAlert.reasons.length > 0 && (
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {readinessAlert.reasons.map((r) => (
                  <span
                    key={r}
                    className="px-2 py-0.5 rounded-md bg-zinc-950/80 text-[10px] font-semibold text-zinc-300"
                  >
                    {r}
                  </span>
                ))}
              </div>
            )}
          </div>
          <Link
            href="/programs?tab=express&goal=mobility&minutes=20"
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-zinc-900 border border-zinc-700 hover:border-lime-400 text-xs font-bold text-lime-300 shrink-0"
          >
            <Zap className="w-3.5 h-3.5" />
            Swap Recovery Session
          </Link>
        </section>
      )}

      {/* 2-for-2 Progression Alerts */}
      {alerts.length > 0 && (
        <section className="rounded-2xl border border-amber-500/40 bg-amber-500/10 p-4">
          <div className="flex items-center gap-2 text-amber-300 font-bold text-sm">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>2-for-2 Rule Triggered: Ready to increase weight or difficulty!</span>
          </div>
          <div className="mt-2 flex flex-wrap gap-2">
            {alerts.map((a) => {
              const targetDay = programDays.find((d) =>
                d.exercises.some((ex) => ex.exerciseId === a.exerciseId)
              );
              const targetHref = `/workout/${encodeURIComponent(
                targetDay?.dayId || nextDayId
              )}?week=${currentWeek}&mode=${mode}&programKey=${encodeURIComponent(
                activeProgramKey
              )}`;
              const bumpLabel =
                a.suggestedWeightKg && a.topWeightKg && a.suggestedWeightKg > a.topWeightKg
                  ? `${a.topWeightKg} → ${a.suggestedWeightKg} kg`
                  : "+2 reps / harder variation";

              return (
                <Link
                  key={a.exerciseId}
                  href={targetHref}
                  className="px-2.5 py-1 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 text-amber-200 text-xs font-semibold transition"
                  title={a.progressionNote || "Open workout to apply target"}
                >
                  {a.exerciseName} ({bumpLabel}) →
                </Link>
              );
            })}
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

      {/* Interactive Daily Habit Check-In (Nutrition, Hydration, Sleep, Steps) */}
      <DailyHabitsCard />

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
