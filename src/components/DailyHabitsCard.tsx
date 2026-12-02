"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  Droplets,
  Moon,
  Utensils,
  Wheat,
  Footprints,
  BookOpen,
} from "lucide-react";
import { useApp } from "@/context/AppContext";
import {
  getGuestHabits,
  saveGuestHabit,
  type GuestHabitEntry,
} from "@/lib/offline-store";

export function DailyHabitsCard({
  onHabitsChange,
}: {
  onHabitsChange?: (habits: GuestHabitEntry[]) => void;
}) {
  const { firebaseUser, authFetch } = useApp();
  const [habits, setHabits] = useState<GuestHabitEntry[]>([]);
  const [saving, setSaving] = useState(false);
  const [todayDate, setTodayDate] = useState("");
  const [recent7Dates, setRecent7Dates] = useState<string[]>([]);

  useEffect(() => {
    let active = true;
    const now = Date.now();
    const today = new Date(now).toISOString().slice(0, 10);
    const days7 = Array.from({ length: 7 }, (_, i) =>
      new Date(now - (6 - i) * 86400000).toISOString().slice(0, 10)
    );

    Promise.resolve().then(() => {
      if (!active) return;
      setTodayDate(today);
      setRecent7Dates(days7);
    });

    if (firebaseUser) {
      authFetch("/api/habits?days=30")
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          if (!active || !d?.habits) return;
          setHabits(d.habits);
          onHabitsChange?.(d.habits);
        })
        .catch(() => {});
    } else {
      Promise.resolve().then(() => {
        if (!active) return;
        const local = getGuestHabits();
        setHabits(local);
        onHabitsChange?.(local);
      });
    }

    return () => {
      active = false;
    };
  }, [firebaseUser, authFetch, onHabitsChange]);

  const todayEntry: GuestHabitEntry = habits.find((h) => h.date === todayDate) || {
    date: todayDate || new Date().toISOString().slice(0, 10),
    proteinHits: false,
    carbsPortioned: false,
    waterLiters: 0,
    sleepHours: 0,
    steps: 0,
  };

  async function persistHabit(patch: Partial<GuestHabitEntry>) {
    const targetDate = todayDate || new Date().toISOString().slice(0, 10);
    const nextEntry: GuestHabitEntry = {
      ...todayEntry,
      ...patch,
      date: targetDate,
    };

    const optimistic = [
      nextEntry,
      ...habits.filter((h) => h.date !== targetDate),
    ];
    setHabits(optimistic);
    onHabitsChange?.(optimistic);

    if (!firebaseUser) {
      const saved = saveGuestHabit(nextEntry);
      setHabits(saved);
      onHabitsChange?.(saved);
      return;
    }

    setSaving(true);
    try {
      const res = await authFetch("/api/habits", {
        method: "POST",
        body: JSON.stringify(nextEntry),
      });
      if (res.ok) {
        const d = await res.json();
        if (d?.habit) {
          const updated = [
            d.habit,
            ...habits.filter((h) => h.date !== targetDate),
          ];
          setHabits(updated);
          onHabitsChange?.(updated);
        }
      }
    } finally {
      setSaving(false);
    }
  }

  const hitsToday =
    (todayEntry.proteinHits ? 1 : 0) +
    (todayEntry.carbsPortioned ? 1 : 0) +
    (todayEntry.waterLiters >= 2.5 ? 1 : 0) +
    (todayEntry.sleepHours >= 7 ? 1 : 0);

  return (
    <section className="rounded-2xl border border-zinc-800 bg-[#131318] p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-black flex items-center gap-2">
            <span>Today&apos;s Recovery &amp; Habit Check-In</span>
            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-lime-400/15 text-lime-300 border border-lime-400/30">
              {hitsToday}/4 Core Pillars
            </span>
          </h3>
          <p className="text-[11px] text-zinc-400 mt-0.5">
            Track daily protein, carbs, hydration, sleep, and steps alongside your lifts.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {saving && <span className="text-[10px] text-zinc-500">Saving...</span>}
          <Link
            href="/blueprint"
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-zinc-700 bg-zinc-900 hover:border-zinc-500 text-[11px] font-bold text-zinc-200"
          >
            <BookOpen className="w-3.5 h-3.5 text-[#FF4D2D]" />
            Blueprint Guide
          </Link>
        </div>
      </div>

      <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-2.5 text-xs">
        <button
          type="button"
          onClick={() => persistHabit({ proteinHits: !todayEntry.proteinHits })}
          className={`rounded-xl border p-3 text-left transition flex items-start gap-2.5 ${
            todayEntry.proteinHits
              ? "border-lime-400/50 bg-lime-400/10"
              : "border-zinc-800 bg-zinc-900/70 hover:border-zinc-700"
          }`}
        >
          <Utensils
            className={`w-4 h-4 shrink-0 mt-0.5 ${
              todayEntry.proteinHits ? "text-lime-400" : "text-[#FF4D2D]"
            }`}
          />
          <div className="flex-1 min-w-0">
            <div className="font-bold text-zinc-100 flex items-center justify-between gap-1">
              <span>Protein First</span>
              {todayEntry.proteinHits && (
                <CheckCircle2 className="w-3.5 h-3.5 text-lime-400 shrink-0" />
              )}
            </div>
            <p className="text-[11px] text-zinc-400 mt-0.5">
              Palm-sized protein every meal
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => persistHabit({ carbsPortioned: !todayEntry.carbsPortioned })}
          className={`rounded-xl border p-3 text-left transition flex items-start gap-2.5 ${
            todayEntry.carbsPortioned
              ? "border-lime-400/50 bg-lime-400/10"
              : "border-zinc-800 bg-zinc-900/70 hover:border-zinc-700"
          }`}
        >
          <Wheat
            className={`w-4 h-4 shrink-0 mt-0.5 ${
              todayEntry.carbsPortioned ? "text-lime-400" : "text-amber-400"
            }`}
          />
          <div className="flex-1 min-w-0">
            <div className="font-bold text-zinc-100 flex items-center justify-between gap-1">
              <span>Portion Carbs</span>
              {todayEntry.carbsPortioned && (
                <CheckCircle2 className="w-3.5 h-3.5 text-lime-400 shrink-0" />
              )}
            </div>
            <p className="text-[11px] text-zinc-400 mt-0.5">
              Fuel around sessions, don&apos;t starve
            </p>
          </div>
        </button>

        <div className="rounded-xl border border-zinc-800 bg-zinc-900/70 p-3 space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="font-bold text-zinc-100 inline-flex items-center gap-1.5">
              <Droplets className="w-3.5 h-3.5 text-sky-400" />
              Water (L)
            </span>
            <span className="text-[11px] font-black text-sky-300">
              {todayEntry.waterLiters}L
            </span>
          </div>
          <div className="flex items-center gap-1">
            {[1, 2.5, 3, 3.5].map((liters) => (
              <button
                key={liters}
                type="button"
                onClick={() => persistHabit({ waterLiters: liters })}
                className={`flex-1 py-1 rounded-md text-[10px] font-bold border ${
                  todayEntry.waterLiters === liters
                    ? "bg-sky-500/20 border-sky-400 text-sky-200"
                    : "bg-zinc-950 border-zinc-800 text-zinc-400 hover:border-zinc-600"
                }`}
              >
                {liters}L
              </button>
            ))}
          </div>
        </div>

        <div className="rounded-xl border border-zinc-800 bg-zinc-900/70 p-3 space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="font-bold text-zinc-100 inline-flex items-center gap-1.5">
              <Moon className="w-3.5 h-3.5 text-lime-400" />
              Sleep (hrs)
            </span>
            <span className="text-[11px] font-black text-lime-300">
              {todayEntry.sleepHours}h
            </span>
          </div>
          <div className="flex items-center gap-1">
            {[6, 7, 7.5, 8].map((hrs) => (
              <button
                key={hrs}
                type="button"
                onClick={() => persistHabit({ sleepHours: hrs })}
                className={`flex-1 py-1 rounded-md text-[10px] font-bold border ${
                  todayEntry.sleepHours === hrs
                    ? "bg-lime-400/20 border-lime-400 text-lime-200"
                    : "bg-zinc-950 border-zinc-800 text-zinc-400 hover:border-zinc-600"
                }`}
              >
                {hrs}h
              </button>
            ))}
          </div>
        </div>

        <div className="rounded-xl border border-zinc-800 bg-zinc-900/70 p-3 space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="font-bold text-zinc-100 inline-flex items-center gap-1.5">
              <Footprints className="w-3.5 h-3.5 text-amber-300" />
              Steps
            </span>
            <span className="text-[11px] font-black text-amber-200">
              {todayEntry.steps.toLocaleString()}
            </span>
          </div>
          <div className="flex items-center gap-1">
            {[5000, 8000, 10000].map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => persistHabit({ steps: st })}
                className={`flex-1 py-1 rounded-md text-[10px] font-bold border ${
                  todayEntry.steps === st
                    ? "bg-amber-500/20 border-amber-400 text-amber-200"
                    : "bg-zinc-950 border-zinc-800 text-zinc-400 hover:border-zinc-600"
                }`}
              >
                {st / 1000}k
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* 7-day compliance strip */}
      {recent7Dates.length === 7 && (
        <div className="flex items-center justify-between gap-2 pt-1 text-[11px] text-zinc-500">
          <span>7-Day Habit Strip</span>
          <div className="flex items-center gap-1.5">
            {recent7Dates.map((dStr) => {
              const found = habits.find((h) => h.date === dStr);
              const count = found
                ? (found.proteinHits ? 1 : 0) +
                  (found.carbsPortioned ? 1 : 0) +
                  (found.waterLiters >= 2.5 ? 1 : 0) +
                  (found.sleepHours >= 7 ? 1 : 0)
                : 0;
              const cls =
                count >= 4
                  ? "bg-lime-400"
                  : count >= 2
                  ? "bg-lime-400/50"
                  : count >= 1
                  ? "bg-amber-400/50"
                  : "bg-zinc-800";
              return (
                <div
                  key={dStr}
                  title={`${dStr}: ${count}/4 pillars`}
                  className={`w-4 h-4 rounded ${cls}`}
                />
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}
