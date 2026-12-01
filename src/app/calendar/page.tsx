"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { CheckCircle2, Calendar as CalendarIcon, ArrowLeftRight, AlertCircle } from "lucide-react";
import { useApp, ScheduleOverride } from "@/context/AppContext";
import { DEFAULT_WEEKLY_PATTERN, getPhaseForWeek, ScheduleSlotType } from "@/lib/program-data";
import { ProtectedRoute } from "@/components/ProtectedRoute";

interface SessionSummary {
  week: number;
  dayId: "A" | "B" | "C" | "D";
  completed: boolean;
}

const SLOT_LABELS: Record<ScheduleSlotType | "Rest", { en: string; bn: string; isWorkout: boolean }> = {
  A: { en: "A · Push", bn: "A · পুশ", isWorkout: true },
  B: { en: "B · Legs", bn: "B · লেগস", isWorkout: true },
  C: { en: "C · Pull", bn: "C · পুল", isWorkout: true },
  D: { en: "D · Core", bn: "D · কোর", isWorkout: true },
  Walk: { en: "Walk", bn: "হাঁটা", isWorkout: false },
  Mobility: { en: "Mobility", bn: "মোবিলিটি", isWorkout: false },
  ActiveRec: { en: "Active Rec.", bn: "রিকভারি", isWorkout: false },
  Rest: { en: "Rest", bn: "বিশ্রাম", isWorkout: false },
};

export default function CalendarPage() {
  const { firebaseUser, profile, lang, t, authFetch, updateProfile } = useApp();
  const [sessions, setSessions] = useState<SessionSummary[]>([]);
  const [swapSource, setSwapSource] = useState<{ week: number; dayIndex: number } | null>(null);
  const [warning, setWarning] = useState<string | null>(null);
  const [fallbackDate, setFallbackDate] = useState("2026-12-01");

  useEffect(() => {
    setFallbackDate(new Date().toISOString().slice(0, 10));
  }, []);

  useEffect(() => {
    if (!firebaseUser) return;
    authFetch("/api/sessions")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.sessions) setSessions(d.sessions);
      })
      .catch(() => {});
  }, [firebaseUser, authFetch]);

  const startDateStr = profile?.startDate || fallbackDate;
  const mode = profile?.defaultMode || "home";
  const overrides = profile?.scheduleOverrides || [];

  function getSlotFor(week: number, dayIndex: number): ScheduleSlotType | "Rest" {
    const ov = overrides.find((o) => o.week === week && o.dayIndex === dayIndex);
    if (ov) return ov.slotType;
    return DEFAULT_WEEKLY_PATTERN[dayIndex]?.type || "Rest";
  }

  function formatDateOffset(week: number, dayIndex: number): string {
    const base = new Date(startDateStr + "T00:00:00");
    base.setDate(base.getDate() + (week - 1) * 7 + dayIndex);
    return base.toLocaleDateString(lang === "bn" ? "bn-BD" : "en-US", {
      month: "short",
      day: "numeric",
    });
  }

  async function handleSwap(targetWeek: number, targetDayIndex: number) {
    if (!firebaseUser) return;
    if (!swapSource) {
      setSwapSource({ week: targetWeek, dayIndex: targetDayIndex });
      setWarning(null);
      return;
    }

    if (swapSource.week !== targetWeek) {
      setSwapSource({ week: targetWeek, dayIndex: targetDayIndex });
      return;
    }

    if (swapSource.dayIndex === targetDayIndex) {
      setSwapSource(null);
      return;
    }

    const slotA = getSlotFor(targetWeek, swapSource.dayIndex);
    const slotB = getSlotFor(targetWeek, targetDayIndex);

    // Check rest-day-after-legs rule
    const nextOverrides: ScheduleOverride[] = [...overrides];
    const upsert = (dayIdx: number, slotType: ScheduleSlotType | "Rest") => {
      const idx = nextOverrides.findIndex(
        (o) => o.week === targetWeek && o.dayIndex === dayIdx
      );
      if (idx >= 0) nextOverrides[idx] = { week: targetWeek, dayIndex: dayIdx, slotType };
      else nextOverrides.push({ week: targetWeek, dayIndex: dayIdx, slotType });
    };

    upsert(swapSource.dayIndex, slotB);
    upsert(targetDayIndex, slotA);

    // Warn if Day B (Legs) is adjacent to Day D (Core/Conditioning) without a rest day
    const weekSlots = Array.from({ length: 7 }, (_, i) => {
      const ov = nextOverrides.find((o) => o.week === targetWeek && o.dayIndex === i);
      return ov ? ov.slotType : DEFAULT_WEEKLY_PATTERN[i].type;
    });
    const bIdx = weekSlots.indexOf("B");
    const dIdx = weekSlots.indexOf("D");
    if (bIdx >= 0 && dIdx >= 0 && Math.abs(bIdx - dIdx) <= 1) {
      setWarning(
        lang === "en"
          ? "Tip: Keep at least one rest/recovery day between Day B (Legs) and Day D."
          : "টিপ: Day B (Legs) এবং Day D-এর মাঝে অন্তত ১ দিন বিশ্রাম রাখুন।"
      );
    } else {
      setWarning(null);
    }

    setSwapSource(null);
    await updateProfile({ scheduleOverrides: nextOverrides });
  }

  return (
    <ProtectedRoute>
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-black tracking-tight flex items-center gap-2">
            <CalendarIcon className="w-6 h-6 text-[#FF4D2D]" />
            {lang === "en" ? "8-Week Blueprint Calendar" : "৮-সপ্তাহের ব্লুপ্রিন্ট ক্যালেন্ডার"}
          </h1>
          <p className="text-xs text-zinc-400 mt-1">{t("rescheduleHint")}</p>
        </div>

        {firebaseUser && (
          <div className="flex items-center gap-2 rounded-xl border border-zinc-800 bg-[#131318] px-3 py-2">
            <label className="text-xs text-zinc-400 font-medium">
              {t("startDateLabel")}:
            </label>
            <input
              type="date"
              value={startDateStr}
              onChange={(e) => updateProfile({ startDate: e.target.value })}
              className="bg-zinc-900 border border-zinc-700 rounded-lg px-2 py-1 text-xs text-white"
            />
          </div>
        )}
      </div>

      {warning && (
        <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 px-3.5 py-2.5 text-xs text-amber-200 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{warning}</span>
        </div>
      )}

      {firebaseUser && (
        <p className="text-xs text-zinc-400 flex items-center gap-1.5">
          <ArrowLeftRight className="w-3.5 h-3.5 text-[#FF4D2D]" />
          {swapSource
            ? lang === "en"
              ? `Select another day in Week ${swapSource.week} to swap with.`
              : `বদলানোর জন্য সপ্তাহ ${swapSource.week}-এর অন্য একটি দিন সিলেক্ট করুন।`
            : lang === "en"
            ? "Tap the swap icon on any day to reschedule within that week."
            : "সপ্তাহের মধ্যে দিন বদলাতে যেকোনো দিনের swap আইকনে ট্যাপ করুন।"}
        </p>
      )}

      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {Array.from({ length: 8 }, (_, idx) => idx + 1).map((week) => {
          const phase = getPhaseForWeek(week);
          return (
            <div
              key={week}
              className="rounded-2xl border border-zinc-800 bg-[#131318] p-4 space-y-2.5"
            >
              <div className="flex items-center justify-between border-b border-zinc-800 pb-2">
                <div>
                  <span className="text-xs font-black uppercase tracking-wider text-zinc-200">
                    {t("weekLabel")} {week}
                  </span>
                  <span className="ml-2 text-xs font-bold text-[#FF4D2D]">
                    {phase.code} · {phase.name[lang]}
                  </span>
                </div>
                <span className="text-[11px] text-zinc-500">
                  {phase.sets}×{phase.reps}
                </span>
              </div>

              <div className="space-y-1.5">
                {DEFAULT_WEEKLY_PATTERN.map((pat, dayIndex) => {
                  const slot = getSlotFor(week, dayIndex);
                  const meta = SLOT_LABELS[slot];
                  const isDone =
                    meta.isWorkout &&
                    sessions.some(
                      (s) => s.week === week && s.dayId === slot && s.completed
                    );
                  const isSwapSelected =
                    swapSource?.week === week && swapSource?.dayIndex === dayIndex;

                  return (
                    <div
                      key={dayIndex}
                      className={`flex items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-xs border transition ${
                        isSwapSelected
                          ? "border-[#FF4D2D] bg-[#FF4D2D]/15"
                          : meta.isWorkout
                          ? "border-zinc-800 bg-zinc-900/90"
                          : "border-transparent bg-zinc-900/40 text-zinc-400"
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="text-[11px] text-zinc-500 w-11 shrink-0">
                          {formatDateOffset(week, dayIndex)}
                        </span>
                        {meta.isWorkout ? (
                          <Link
                            href={`/workout/${slot}?week=${week}&mode=${mode}`}
                            className="font-bold text-zinc-100 hover:text-[#FF4D2D] truncate"
                          >
                            {meta[lang]}
                          </Link>
                        ) : (
                          <span className="truncate">{meta[lang]}</span>
                        )}
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        {isDone && (
                          <CheckCircle2 className="w-3.5 h-3.5 text-lime-400" />
                        )}
                        {firebaseUser && (
                          <button
                            onClick={() => handleSwap(week, dayIndex)}
                            className="p-1 rounded-md text-zinc-500 hover:text-white hover:bg-zinc-800"
                            title="Swap day"
                          >
                            <ArrowLeftRight className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
    </ProtectedRoute>
  );
}
