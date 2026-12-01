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
} from "lucide-react";
import { useApp } from "@/context/AppContext";
import { getPhaseForWeek } from "@/lib/program-data";
import { LandingPage } from "@/components/LandingPage";

interface SessionSummary {
  cycleNumber?: number;
  week: number;
  dayId: "A" | "B" | "C" | "D";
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
    authFetch,
    programDays,
    updateProfile,
  } = useApp();

  const [sessions, setSessions] = useState<SessionSummary[]>([]);
  const [alerts, setAlerts] = useState<TwoForTwoAlert[]>([]);
  const isClient = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false
  );

  useEffect(() => {
    if (!firebaseUser) return;
    let active = true;
    authFetch("/api/sessions")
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
  }, [firebaseUser, authFetch]);

  const currentWeek = useMemo(() => {
    if (!profile?.startDate || !isClient) return 1;
    const start = new Date(profile.startDate + "T00:00:00");
    const diffDays = Math.floor((Date.now() - start.getTime()) / 86400000);
    const week = Math.floor(diffDays / 7) + 1;
    return Math.max(1, Math.min(8, week));
  }, [profile?.startDate, isClient]);

  const phase = getPhaseForWeek(currentWeek);
  const mode = profile?.defaultMode || "home";
  const currentCycle = profile?.currentCycle || 1;

  const cycleSessions = sessions.filter(
    (s) => (s.cycleNumber || 1) === currentCycle
  );
  const completedCount = cycleSessions.filter((s) => s.completed).length;
  const totalWorkouts = 32; // 8 weeks * 4 days

  const nextDayId = useMemo<"A" | "B" | "C" | "D">(() => {
    const order: ("A" | "B" | "C" | "D")[] = ["A", "B", "C", "D"];
    const doneThisWeek = new Set(
      cycleSessions
        .filter((s) => s.week === currentWeek && s.completed)
        .map((s) => s.dayId)
    );
    return order.find((d) => !doneThisWeek.has(d)) || "A";
  }, [cycleSessions, currentWeek]);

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
      {/* Hero Banner */}
      <section className="relative overflow-hidden rounded-2xl border border-zinc-800 bg-gradient-to-br from-[#16161C] via-[#111116] to-[#1D1210] p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase tracking-wider bg-lime-400/15 text-lime-300 border border-lime-400/30">
              <Sparkles className="w-3 h-3" />
              {currentCycle > 1 ? `Cycle ${currentCycle} · ` : ""}Week {currentWeek} / 8 · {phase.code} · {phase.name}
            </span>
            <h1 className="mt-2 text-2xl sm:text-3xl font-black tracking-tight">
              8Shift{" "}
              <span className="text-[#FF4D2D] font-extrabold text-lg sm:text-xl">
                8-Week Body Transformation
              </span>
            </h1>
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
              {currentWeek === 8 ? `${Math.ceil(phase.sets / 2)} (Taper)` : phase.sets}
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
          {phase.note}
        </p>

        {currentWeek === 8 && (
          <div className="mt-3 rounded-xl bg-lime-400/10 border border-lime-400/30 px-3 py-2 text-xs font-semibold text-lime-300 flex flex-wrap items-center justify-between gap-2">
            <span>
              WEEK 8 TAPER: Half Volume + Retest —{" "}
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
                href={`/workout/${nextDay.dayId}?week=${currentWeek}&mode=${mode}`}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#FF4D2D] hover:bg-[#ff6245] text-white text-sm font-bold shadow-lg shadow-[#FF4D2D]/20 transition"
              >
                <Play className="w-4 h-4 fill-current" />
                Start Workout
              </Link>
            </div>
          </div>
        </section>
      )}

      {/* All 4 Training Days */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold uppercase tracking-wider text-zinc-400">
            Week {currentWeek} Training Days
          </h3>
          <Link
            href="/calendar"
            className="text-xs font-semibold text-[#FF4D2D] hover:underline flex items-center gap-0.5"
          >
            Full 8-Week Calendar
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
                href={`/workout/${day.dayId}?week=${currentWeek}&mode=${mode}`}
                className="group rounded-2xl border border-zinc-800 bg-[#131318] hover:border-zinc-600 p-4 transition flex items-center justify-between gap-3"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="inline-flex h-6 w-6 items-center justify-center rounded-md bg-zinc-800 text-xs font-black text-white group-hover:bg-[#FF4D2D] transition">
                      {day.dayId}
                    </span>
                    <span className="font-bold text-sm">{day.title}</span>
                    {isDone && (
                      <CheckCircle2 className="w-4 h-4 text-lime-400 shrink-0" />
                    )}
                  </div>
                  <p className="mt-1 text-xs text-zinc-400">{day.muscleFocus}</p>
                </div>
                <ChevronRight className="w-4 h-4 text-zinc-500 group-hover:text-white transition shrink-0" />
              </Link>
            );
          })}
        </div>
      </section>

      {/* Nutrition & Recovery Rules (All 4 Blueprint Rules) */}
      <section className="rounded-2xl border border-zinc-800 bg-[#131318] p-4 space-y-3">
        <h3 className="text-sm font-bold uppercase tracking-wider text-zinc-400">
          Nutrition & Recovery Rules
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
    </div>
  );
}
