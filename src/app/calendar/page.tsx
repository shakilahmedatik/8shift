"use client";

import React, { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  Calendar as CalendarIcon,
  ArrowLeftRight,
  AlertCircle,
  FastForward,
  RotateCcw,
  Trash2,
} from "lucide-react";
import { useApp, ScheduleOverride } from "@/context/AppContext";
import { DEFAULT_WEEKLY_PATTERN, getPhaseForWeek } from "@/lib/program-data";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import { shiftMissedDaysForward } from "@/lib/schedule";
import { removeSessionFromOfflineStore } from "@/lib/offline-store";

interface SessionSummary {
  _id?: string;
  programKey?: string;
  cycleNumber?: number;
  week: number;
  dayId: string;
  completed: boolean;
}

const NON_WORKOUT_LABELS: Record<string, string> = {
  Walk: "Walk",
  Mobility: "Mobility",
  ActiveRec: "Active Rec.",
  Rest: "Rest",
};

function buildDefaultWeekSlots(dayIds: string[]): string[] {
  if (
    dayIds.length === 4 &&
    dayIds[0] === "A" &&
    dayIds[1] === "B" &&
    dayIds[2] === "C" &&
    dayIds[3] === "D"
  ) {
    return DEFAULT_WEEKLY_PATTERN.map((p) => p.type);
  }
  const restPool = ["Walk", "Mobility", "ActiveRec", "Rest"];
  const slots: string[] = [];
  // Spread training days evenly across 7 days
  const trainingPositions = new Set<number>();
  for (let i = 0; i < Math.min(7, dayIds.length); i++) {
    trainingPositions.add(Math.floor((i * 7) / dayIds.length));
  }
  let dIdx = 0;
  let rIdx = 0;
  for (let i = 0; i < 7; i++) {
    if (trainingPositions.has(i) && dIdx < dayIds.length) {
      slots.push(dayIds[dIdx++]);
    } else {
      slots.push(restPool[rIdx % restPool.length]);
      rIdx++;
    }
  }
  return slots;
}

export default function CalendarPage() {
  const {
    firebaseUser,
    profile,
    trainingPrefs,
    activeProgram,
    programDays,
    authFetch,
    updateProfile,
  } = useApp();
  const [sessions, setSessions] = useState<SessionSummary[]>([]);
  const [swapSource, setSwapSource] = useState<{ week: number; dayIndex: number } | null>(null);
  const [warning, setWarning] = useState<string | null>(null);
  const [shiftFeedback, setShiftFeedback] = useState<string | null>(null);
  const isClient = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false
  );
  const fallbackDate = isClient ? new Date().toISOString().slice(0, 10) : "2026-12-01";
  const activeProgramKey = trainingPrefs.activeProgramKey || "transform8";
  const totalWeeks = activeProgram?.weeks || 8;

  useEffect(() => {
    if (!firebaseUser) return;
    let active = true;
    authFetch(`/api/sessions?programKey=${encodeURIComponent(activeProgramKey)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (active && d?.sessions) setSessions(d.sessions);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [firebaseUser, authFetch, activeProgramKey]);

  const startDateStr = profile?.startDate || fallbackDate;
  const mode = profile?.defaultMode || "home";
  const currentCycle = profile?.currentCycle || 1;
  const cycleSessions = sessions.filter(
    (s) =>
      (s.programKey || "transform8") === activeProgramKey &&
      (s.cycleNumber || 1) === currentCycle
  );
  const overrides = profile?.scheduleOverrides || [];

  const dayMap = useMemo(() => {
    const map = new Map<string, { code: string; title: string }>();
    for (const d of programDays) {
      map.set(d.dayId, { code: d.code, title: d.title });
    }
    return map;
  }, [programDays]);

  const defaultWeekSlots = useMemo(
    () => buildDefaultWeekSlots(programDays.map((d) => d.dayId)),
    [programDays]
  );

  function getSlotFor(week: number, dayIndex: number): string {
    const ov = overrides.find((o) => o.week === week && o.dayIndex === dayIndex);
    if (ov && (dayMap.has(ov.slotType) || NON_WORKOUT_LABELS[ov.slotType])) {
      return ov.slotType;
    }
    return defaultWeekSlots[dayIndex] || "Rest";
  }

  function formatDateOffset(week: number, dayIndex: number): string {
    const base = new Date(startDateStr + "T00:00:00");
    base.setDate(base.getDate() + (week - 1) * 7 + dayIndex);
    return base.toLocaleDateString("en-US", {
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

    const nextOverrides: ScheduleOverride[] = [...overrides];
    const upsert = (dayIdx: number, slotType: string) => {
      const idx = nextOverrides.findIndex(
        (o) => o.week === targetWeek && o.dayIndex === dayIdx
      );
      if (idx >= 0) nextOverrides[idx] = { week: targetWeek, dayIndex: dayIdx, slotType };
      else nextOverrides.push({ week: targetWeek, dayIndex: dayIdx, slotType });
    };

    upsert(swapSource.dayIndex, slotB);
    upsert(targetDayIndex, slotA);

    const weekSlots = Array.from({ length: 7 }, (_, i) => {
      const ov = nextOverrides.find((o) => o.week === targetWeek && o.dayIndex === i);
      return ov ? ov.slotType : defaultWeekSlots[i] || "Rest";
    });
    const bIdx = weekSlots.indexOf("B");
    const dIdx = weekSlots.indexOf("D");
    if (bIdx >= 0 && dIdx >= 0 && Math.abs(bIdx - dIdx) <= 1) {
      setWarning("Tip: Keep at least one rest/recovery day between Day B (Legs) and Day D.");
    } else {
      setWarning(null);
    }

    setSwapSource(null);
    await updateProfile({ scheduleOverrides: nextOverrides });
  }

  async function handleShiftMissedWeek(targetWeek: number, nowMs: number) {
    if (!firebaseUser) return;
    setShiftFeedback(null);
    const startMs = new Date(startDateStr + "T00:00:00").getTime();
    const diffDays = isClient ? Math.floor((nowMs - startMs) / 86400000) : 0;
    const rawDayIdx = diffDays - (targetWeek - 1) * 7;
    const currentDayIndex = Math.max(1, Math.min(6, rawDayIdx > 0 ? rawDayIdx : 6));

    const currentSlots = Array.from({ length: 7 }, (_, i) => getSlotFor(targetWeek, i));
    const completedDayIds = new Set(
      cycleSessions.filter((s) => s.week === targetWeek && s.completed).map((s) => s.dayId)
    );
    const workoutDayIds = new Set(programDays.map((d) => d.dayId));

    const { shiftedCount, nextSlots } = shiftMissedDaysForward({
      weekSlots: currentSlots,
      completedDayIds,
      workoutDayIds,
      currentDayIndex,
    });

    if (shiftedCount === 0) {
      setShiftFeedback(`Week ${targetWeek}: No missed days to shift cleanly.`);
      return;
    }

    const filtered = overrides.filter((o) => o.week !== targetWeek);
    nextSlots.forEach((slotType, dayIndex) => {
      filtered.push({ week: targetWeek, dayIndex, slotType });
    });
    await updateProfile({ scheduleOverrides: filtered });
    setShiftFeedback(
      `Shifted ${shiftedCount} missed workout${shiftedCount > 1 ? "s" : ""} forward in Week ${targetWeek}.`
    );
  }

  async function handleResetWeek(targetWeek: number) {
    if (!firebaseUser) return;
    const filtered = overrides.filter((o) => o.week !== targetWeek);
    await updateProfile({ scheduleOverrides: filtered });
    setShiftFeedback(`Reset Week ${targetWeek} to default schedule.`);
  }

  async function handleDeleteSession(week: number, dayId: string) {
    if (!firebaseUser) return;
    if (
      !window.confirm(
        `Delete logged workout for Week ${week} · Day ${dayId}?`
      )
    ) {
      return;
    }
    const params = new URLSearchParams({
      programKey: activeProgramKey,
      cycleNumber: String(currentCycle),
      week: String(week),
      dayId,
    });
    const res = await authFetch(`/api/sessions?${params.toString()}`, {
      method: "DELETE",
    });
    if (res.ok) {
      removeSessionFromOfflineStore({
        programKey: activeProgramKey,
        cycleNumber: currentCycle,
        week,
        dayId,
      });
      setSessions((prev) =>
        prev.filter(
          (s) =>
            !(
              (s.programKey || "transform8") === activeProgramKey &&
              (s.cycleNumber || 1) === currentCycle &&
              s.week === week &&
              s.dayId === dayId
            )
        )
      );
      setShiftFeedback(`Deleted Week ${week} · Day ${dayId} workout log.`);
    }
  }

  return (
    <ProtectedRoute>
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-black tracking-tight flex items-center gap-2">
              <CalendarIcon className="w-6 h-6 text-[#FF4D2D]" />
              {activeProgram?.name || "8-Week Blueprint"} Calendar
            </h1>
            <p className="text-xs text-zinc-400 mt-1">
              Missed a day? Never double up heavy leg/compound sessions back-to-back. Tap swap to reschedule within any week.
            </p>
          </div>

          {firebaseUser && (
            <div className="flex items-center gap-2 rounded-xl border border-zinc-800 bg-[#131318] px-3 py-2">
              <label className="text-xs text-zinc-400 font-medium">
                Program Start Date:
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

        {shiftFeedback && (
          <div className="rounded-xl border border-lime-400/40 bg-lime-400/10 px-3.5 py-2.5 text-xs text-lime-200 font-semibold">
            {shiftFeedback}
          </div>
        )}

        {firebaseUser && (
          <p className="text-xs text-zinc-400 flex items-center gap-1.5">
            <ArrowLeftRight className="w-3.5 h-3.5 text-[#FF4D2D]" />
            {swapSource
              ? `Select another day in Week ${swapSource.week} to swap with.`
              : "Tap the swap icon on any day to reschedule within that week."}
          </p>
        )}

        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {Array.from({ length: totalWeeks }, (_, idx) => idx + 1).map((week) => {
            const phase = getPhaseForWeek(week);
            return (
              <div
                key={week}
                className="rounded-2xl border border-zinc-800 bg-[#131318] p-4 space-y-2.5"
              >
                <div className="flex items-center justify-between border-b border-zinc-800 pb-2">
                  <div>
                    <span className="text-xs font-black uppercase tracking-wider text-zinc-200">
                      Week {week}
                    </span>
                    {activeProgramKey.startsWith("transform8") && (
                      <span className="ml-2 text-xs font-bold text-[#FF4D2D]">
                        {phase.code} · {phase.name}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="text-[11px] text-zinc-500">
                      {phase.sets}×{phase.reps}
                    </span>
                    {firebaseUser && (
                      <button
                        type="button"
                        onClick={() => handleShiftMissedWeek(week, Date.now())}
                        className="p-1 rounded-md bg-zinc-900 border border-zinc-800 text-zinc-400 hover:text-lime-300 hover:border-lime-400/40 transition"
                        title={`Shift missed Week ${week} sessions forward`}
                      >
                        <FastForward className="w-3 h-3" />
                      </button>
                    )}
                    {firebaseUser && overrides.some((o) => o.week === week) && (
                      <button
                        type="button"
                        onClick={() => handleResetWeek(week)}
                        className="p-1 rounded-md bg-zinc-900 border border-zinc-800 text-zinc-400 hover:text-white transition"
                        title={`Reset Week ${week} swaps`}
                      >
                        <RotateCcw className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                </div>

                <div className="space-y-1.5">
                  {Array.from({ length: 7 }, (_, dayIndex) => {
                    const slot = getSlotFor(week, dayIndex);
                    const workoutInfo = dayMap.get(slot);
                    const isWorkout = Boolean(workoutInfo);
                    const label = workoutInfo
                      ? `${workoutInfo.code} · ${workoutInfo.title}`
                      : NON_WORKOUT_LABELS[slot] || "Rest";

                    const isDone =
                      isWorkout &&
                      cycleSessions.some(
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
                            : isWorkout
                            ? "border-zinc-800 bg-zinc-900/90"
                            : "border-transparent bg-zinc-900/40 text-zinc-400"
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="text-[11px] text-zinc-500 w-11 shrink-0">
                            {formatDateOffset(week, dayIndex)}
                          </span>
                          {isWorkout ? (
                            <Link
                              href={`/workout/${encodeURIComponent(
                                slot
                              )}?week=${week}&mode=${mode}&programKey=${encodeURIComponent(
                                activeProgramKey
                              )}`}
                              className="font-bold text-zinc-100 hover:text-[#FF4D2D] truncate"
                            >
                              {label}
                            </Link>
                          ) : (
                            <span className="truncate">{label}</span>
                          )}
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          {isDone && (
                            <>
                              <CheckCircle2 className="w-3.5 h-3.5 text-lime-400" />
                              {firebaseUser && (
                                <button
                                  type="button"
                                  onClick={() => handleDeleteSession(week, slot)}
                                  className="p-1 rounded-md text-zinc-500 hover:text-rose-400 hover:bg-zinc-800"
                                  title="Delete logged workout"
                                >
                                  <Trash2 className="w-3 h-3" />
                                </button>
                              )}
                            </>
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
