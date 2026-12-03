"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Trophy,
  Ruler,
  Plus,
  Trash2,
  Save,
  AlertTriangle,
  Share2,
  TrendingUp,
} from "lucide-react";
import { useApp } from "@/context/AppContext";
import { RETEST_BENCHMARKS } from "@/lib/program-data";
import { kgToDisplay, estimateOneRepMax } from "@/lib/units";
import { useHydrated } from "@/lib/use-hydrated";
import {
  getGuestHabits,
  getGuestMeasurements,
  getGuestSessions,
  removeSessionFromOfflineStore,
  saveGuestMeasurements,
  type GuestHabitEntry,
} from "@/lib/offline-store";
import type { AnalyticsSessionInput } from "@/lib/analytics";
import { ProAnalyticsPanel } from "@/components/ProAnalyticsPanel";
import {
  ShareSummaryCardModal,
  type ShareCardPayload,
} from "@/components/ShareSummaryCard";

interface BenchmarkData {
  pushups60s?: number;
  squats60s?: number;
  plankMaxSec?: number;
  row8rmKg?: number;
}

interface MeasurementEntry {
  _id: string;
  date: string;
  week: number;
  weightKg?: number;
  waistCm?: number;
  chestCm?: number;
  armsCm?: number;
  thighsCm?: number;
}

interface PrEntry {
  exerciseId: string;
  exerciseName: string;
  maxWeightKg: number;
  maxReps: number;
  maxDurationSec?: number;
  date: string;
}

export default function ProgressPage() {
  const hydrated = useHydrated();
  const {
    firebaseUser,
    profile,
    trainingPrefs,
    activeProgram,
    programDays,
    weightUnit: appWeightUnit,
    authFetch,
    loginWithGoogle,
  } = useApp();
  const weightUnit = hydrated ? appWeightUnit : "kg";
  const effectiveExperienceLevel = hydrated ? trainingPrefs.experienceLevel : "beginner";

  const [week1, setWeek1] = useState<BenchmarkData>({});
  const [week8, setWeek8] = useState<BenchmarkData>({});
  const [savingBench, setSavingBench] = useState(false);

  const [measurements, setMeasurements] = useState<MeasurementEntry[]>([]);
  const [mForm, setMForm] = useState({
    week: 1,
    weightKg: "",
    waistCm: "",
    chestCm: "",
    armsCm: "",
    thighsCm: "",
  });

  const [sessions, setSessions] = useState<
    (AnalyticsSessionInput & { _id?: string; clientSessionId?: string })[]
  >([]);
  const [showAllSessions, setShowAllSessions] = useState(false);
  const [deletingKey, setDeletingKey] = useState<string | null>(null);
  const [habits, setHabits] = useState<GuestHabitEntry[]>([]);
  const [prs, setPrs] = useState<PrEntry[]>([]);
  const [alerts, setAlerts] = useState<
    {
      exerciseId: string;
      exerciseName: string;
      topWeightKg?: number;
      suggestedWeightKg?: number;
      progressionNote?: string;
    }[]
  >([]);
  const [sharePayload, setSharePayload] = useState<ShareCardPayload | null>(
    null
  );

  const loadProgressData = useCallback(async () => {
    if (!firebaseUser) {
      const localSessions = getGuestSessions();
      const localMeas = getGuestMeasurements();
      const localHabits = getGuestHabits();

      const prMap = new Map<string, PrEntry>();
      for (const s of localSessions) {
        for (const ex of s.exercises || []) {
          for (const st of ex.sets || []) {
            if (!st.completed || st.setType === "warmup") continue;
            const prev = prMap.get(ex.exerciseId);
            if (
              !prev ||
              st.weightKg > prev.maxWeightKg ||
              (st.weightKg === prev.maxWeightKg && st.reps > prev.maxReps)
            ) {
              prMap.set(ex.exerciseId, {
                exerciseId: ex.exerciseId,
                exerciseName: ex.exerciseName,
                maxWeightKg: st.weightKg,
                maxReps: st.reps,
                maxDurationSec: st.durationSec,
                date: s.sessionDate,
              });
            }
          }
        }
      }

      setSessions(localSessions);
      setMeasurements(localMeas);
      setHabits(localHabits);
      setPrs(Array.from(prMap.values()));
      setAlerts([]);
      return;
    }

    const [benchRes, measRes, sessRes, habitRes] = await Promise.all([
      authFetch("/api/benchmarks").catch(() => null),
      authFetch("/api/measurements").catch(() => null),
      authFetch("/api/sessions").catch(() => null),
      authFetch("/api/habits?days=84").catch(() => null),
    ]);

    if (benchRes?.ok) {
      const d = await benchRes.json();
      if (d?.week1) setWeek1(d.week1);
      if (d?.week8) setWeek8(d.week8);
    }
    if (measRes?.ok) {
      const d = await measRes.json();
      if (d?.measurements) setMeasurements(d.measurements);
    }
    if (sessRes?.ok) {
      const d = await sessRes.json();
      if (d?.sessions) setSessions(d.sessions);
      if (d?.prs) setPrs(d.prs);
      if (d?.twoForTwoAlerts) setAlerts(d.twoForTwoAlerts);
    }
    if (habitRes?.ok) {
      const d = await habitRes.json();
      if (d?.habits) setHabits(d.habits);
    }
  }, [firebaseUser, authFetch]);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) void loadProgressData();
    });
    return () => {
      active = false;
    };
  }, [loadProgressData]);

  async function saveBenchmarks(stage: "week1" | "week8") {
    if (!firebaseUser) return;
    setSavingBench(true);
    try {
      const payload = stage === "week1" ? week1 : week8;
      await authFetch("/api/benchmarks", {
        method: "POST",
        body: JSON.stringify({ stage, ...payload }),
      });
    } finally {
      setSavingBench(false);
    }
  }

  async function addMeasurement(e: React.FormEvent) {
    e.preventDefault();
    if (!firebaseUser) {
      const newEntry: MeasurementEntry = {
        _id: `guest-m-${Date.now()}`,
        date: new Date().toISOString().slice(0, 10),
        week: mForm.week,
        weightKg: mForm.weightKg ? Number(mForm.weightKg) : undefined,
        waistCm: mForm.waistCm ? Number(mForm.waistCm) : undefined,
        chestCm: mForm.chestCm ? Number(mForm.chestCm) : undefined,
        armsCm: mForm.armsCm ? Number(mForm.armsCm) : undefined,
        thighsCm: mForm.thighsCm ? Number(mForm.thighsCm) : undefined,
      };
      const next = [...measurements, newEntry];
      setMeasurements(next);
      saveGuestMeasurements(next);
      setMForm({
        week: mForm.week,
        weightKg: "",
        waistCm: "",
        chestCm: "",
        armsCm: "",
        thighsCm: "",
      });
      return;
    }

    const res = await authFetch("/api/measurements", {
      method: "POST",
      body: JSON.stringify(mForm),
    });
    if (res.ok) {
      const data = await res.json();
      setMeasurements((prev) => [...prev, data.measurement]);
      setMForm({
        week: mForm.week,
        weightKg: "",
        waistCm: "",
        chestCm: "",
        armsCm: "",
        thighsCm: "",
      });
    }
  }

  async function deleteMeasurement(id: string) {
    if (!firebaseUser) {
      const next = measurements.filter((m) => m._id !== id);
      setMeasurements(next);
      saveGuestMeasurements(next);
      return;
    }
    await authFetch(`/api/measurements?id=${id}`, { method: "DELETE" });
    setMeasurements((prev) => prev.filter((m) => m._id !== id));
  }

  async function deleteWorkoutSession(
    s: AnalyticsSessionInput & { _id?: string; clientSessionId?: string }
  ) {
    const key =
      s._id ||
      `${s.programKey || "transform8"}:${s.cycleNumber || 1}:${s.week}:${s.dayId}`;
    if (
      !window.confirm(
        `Delete workout W${s.week} · Day ${s.dayId} (${s.sessionDate})? This will also update your PRs and analytics.`
      )
    ) {
      return;
    }
    setDeletingKey(key);
    try {
      if (firebaseUser) {
        const params = new URLSearchParams();
        if (s._id) {
          params.set("id", s._id);
        } else {
          params.set("programKey", s.programKey || "transform8");
          params.set("cycleNumber", String(s.cycleNumber || 1));
          params.set("week", String(s.week));
          params.set("dayId", s.dayId);
        }
        await authFetch(`/api/sessions?${params.toString()}`, { method: "DELETE" });
      }
      removeSessionFromOfflineStore({
        programKey: s.programKey,
        cycleNumber: s.cycleNumber,
        week: s.week,
        dayId: s.dayId,
      });
      await loadProgressData();
    } finally {
      setDeletingKey(null);
    }
  }

  const benchmarkKeyMap = {
    pushups_60s: "pushups60s",
    squats_60s: "squats60s",
    plank_max_sec: "plankMaxSec",
    row_8rm_kg: "row8rmKg",
  } as const;

  const weightPoints = measurements.filter((m) => typeof m.weightKg === "number");
  const completedWorkouts = useMemo(
    () => sessions.filter((s) => s.completed !== false).length,
    [sessions]
  );

  const athleteName =
    firebaseUser?.displayName || profile?.displayName || "Guest Athlete";
  const programName = activeProgram?.name || "8Shift Training";
  const cycleWeeks = activeProgram?.weeks || 8;
  const stageLabel = `${effectiveExperienceLevel} athlete`;

  function openRetestShareCard() {
    const formatDelta = (v1?: number, v8?: number, suffix = "") => {
      if (typeof v1 === "number" && typeof v8 === "number") {
        const diff = Math.round((v8 - v1) * 10) / 10;
        return `${v1} → ${v8}${suffix} (${diff >= 0 ? `+${diff}` : diff})`;
      }
      if (typeof v8 === "number") return `${v8}${suffix}`;
      if (typeof v1 === "number") return `${v1}${suffix} (W1)`;
      return "Not logged";
    };

    setSharePayload({
      kind: "retest",
      athleteName,
      stageLabel,
      programName,
      headline: `WEEK 1 → WEEK ${cycleWeeks} RETEST`,
      subline: "Measurable proof from disciplined consistency",
      metrics: [
        {
          label: "Push-Ups (60s)",
          value: formatDelta(week1.pushups60s, week8.pushups60s, " reps"),
          accent: "#A3E635",
        },
        {
          label: "Squats (60s)",
          value: formatDelta(week1.squats60s, week8.squats60s, " reps"),
          accent: "#A3E635",
        },
        {
          label: "Plank Max Hold",
          value: formatDelta(week1.plankMaxSec, week8.plankMaxSec, "s"),
          accent: "#38BDF8",
        },
        {
          label: "Row 8RM Load",
          value: formatDelta(
            week1.row8rmKg ? kgToDisplay(week1.row8rmKg, weightUnit) : undefined,
            week8.row8rmKg ? kgToDisplay(week8.row8rmKg, weightUnit) : undefined,
            ` ${weightUnit}`
          ),
          accent: "#FF4D2D",
        },
      ],
      footerStat: `${completedWorkouts} completed workouts logged on 8Shift`,
    });
  }

  function openPrShareCard(pr: PrEntry) {
    const e1rm =
      pr.maxWeightKg > 0 && pr.maxReps > 0
        ? kgToDisplay(estimateOneRepMax(pr.maxWeightKg, pr.maxReps), weightUnit)
        : 0;
    setSharePayload({
      kind: "pr",
      athleteName,
      stageLabel,
      programName,
      headline: `PR: ${pr.exerciseName.toUpperCase()}`,
      subline: `Personal Best set on ${pr.date}`,
      metrics: [
        {
          label: "Best Load",
          value:
            pr.maxWeightKg > 0
              ? `${kgToDisplay(pr.maxWeightKg, weightUnit)} ${weightUnit}`
              : "Bodyweight",
          accent: "#A3E635",
        },
        {
          label: pr.maxDurationSec ? "Best Hold" : "Reps Completed",
          value: pr.maxDurationSec ? `${pr.maxDurationSec} sec` : `${pr.maxReps} reps`,
          accent: "#FFFFFF",
        },
        {
          label: "Estimated 1RM",
          value: e1rm > 0 ? `${e1rm} ${weightUnit}` : "Endurance",
          accent: "#FF4D2D",
        },
        {
          label: "Total Workouts",
          value: `${completedWorkouts}`,
          accent: "#38BDF8",
        },
      ],
      footerStat: `8Shift Strength & Hypertrophy Analytics · ${stageLabel}`,
    });
  }

  function openWorkoutRecapShareCard(s: AnalyticsSessionInput) {
    const hardSets = (s.exercises || []).reduce(
      (sum, ex) =>
        sum +
        (ex.sets || []).filter((st) => st.completed !== false && st.setType !== "warmup")
          .length,
      0
    );
    const tonnageKg = (s.exercises || []).reduce(
      (sum, ex) =>
        sum +
        (ex.sets || [])
          .filter(
            (st) =>
              st.completed !== false &&
              st.setType !== "warmup" &&
              st.weightKg > 0 &&
              st.reps > 0
          )
          .reduce((a, st) => a + st.weightKg * st.reps, 0),
      0
    );

    setSharePayload({
      kind: "workout",
      athleteName,
      stageLabel,
      programName: s.programKey || programName,
      headline: `WEEK ${s.week} · DAY ${s.dayId}`,
      subline: `Completed session on ${s.sessionDate}`,
      metrics: [
        { label: "Hard Sets Logged", value: `${hardSets}`, accent: "#A3E635" },
        {
          label: "Volume Lifted",
          value:
            tonnageKg > 0
              ? `${kgToDisplay(Math.round(tonnageKg), weightUnit).toLocaleString()} ${weightUnit}`
              : `${(s.exercises || []).length} moves`,
          accent: "#FFFFFF",
        },
        {
          label: "Duration",
          value: s.durationMinutes ? `${s.durationMinutes} min` : "Logged",
          accent: "#38BDF8",
        },
        {
          label: "Session RPE",
          value: s.sessionRpe ? `RPE ${s.sessionRpe}` : "Complete",
          accent: "#FF4D2D",
        },
      ],
      footerStat: `${completedWorkouts} total sessions completed on 8Shift`,
    });
  }

  const totalWeeks = activeProgram?.weeks || 8;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-black tracking-tight flex items-center gap-2">
            <TrendingUp className="w-6 h-6 text-[#FF4D2D]" />
            Pro Analytics &amp; Progress
          </h1>
          <p className="text-xs text-zinc-400 mt-1">
            Weekly muscle volume landmarks, e1RM curves, 12-week heatmap, and shareable results.
          </p>
        </div>

        {!firebaseUser && (
          <button
            type="button"
            onClick={loginWithGoogle}
            className="px-4 py-2 rounded-xl bg-[#FF4D2D] text-white text-xs font-black"
          >
            Sign in to Sync Cloud History
          </button>
        )}
      </div>

      {/* 2-for-2 Alerts */}
      {alerts.length > 0 && (
        <section className="rounded-2xl border border-amber-500/40 bg-amber-500/10 p-4">
          <div className="flex items-center gap-2 text-amber-300 font-bold text-sm">
            <AlertTriangle className="w-4 h-4" />
            <span>2-for-2 Rule Triggered: Ready to increase weight or difficulty!</span>
          </div>
          <div className="mt-2 flex flex-wrap gap-2">
            {alerts.map((a) => (
              <span
                key={a.exerciseId}
                className="px-2.5 py-1 rounded-lg bg-amber-500/20 text-amber-200 text-xs font-semibold"
                title={a.progressionNote}
              >
                {a.exerciseName}
                {a.suggestedWeightKg && a.topWeightKg && a.suggestedWeightKg > a.topWeightKg
                  ? ` (${a.topWeightKg} → ${a.suggestedWeightKg} kg)`
                  : " (+progression)"}
              </span>
            ))}
          </div>
        </section>
      )}

      {/* Pro Training Analytics */}
      <ProAnalyticsPanel
        sessions={sessions}
        experienceLevel={effectiveExperienceLevel}
        weightUnit={weightUnit}
        programDays={programDays}
        habits={habits}
      />

      {/* Week 1 vs Week 8 Retest + Share Card */}
      <section className="rounded-2xl border border-zinc-800 bg-[#131318] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-black flex items-center gap-2">
            <Trophy className="w-5 h-5 text-[#FF4D2D]" />
            Week 1 vs Week 8 Retest
          </h2>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={openRetestShareCard}
              className="px-3 py-1.5 rounded-xl border border-lime-400/40 bg-lime-400/10 hover:bg-lime-400/20 text-lime-300 text-xs font-bold flex items-center gap-1.5"
            >
              <Share2 className="w-3.5 h-3.5" />
              Share Card
            </button>
            {firebaseUser && (
              <>
                <button
                  type="button"
                  onClick={() => saveBenchmarks("week1")}
                  disabled={savingBench}
                  className="px-3 py-1.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-xs font-bold flex items-center gap-1"
                >
                  <Save className="w-3.5 h-3.5" />
                  Save Week 1
                </button>
                <button
                  type="button"
                  onClick={() => saveBenchmarks("week8")}
                  disabled={savingBench}
                  className="px-3 py-1.5 rounded-xl bg-[#FF4D2D] hover:bg-[#ff6245] text-white text-xs font-bold flex items-center gap-1"
                >
                  <Save className="w-3.5 h-3.5" />
                  Save Week 8
                </button>
              </>
            )}
          </div>
        </div>

        <div className="space-y-2.5">
          {RETEST_BENCHMARKS.map((b) => {
            const key = benchmarkKeyMap[b.id];
            const v1 = week1[key];
            const v8 = week8[key];
            const diff =
              typeof v1 === "number" && typeof v8 === "number" ? v8 - v1 : null;
            const pct =
              diff !== null && v1 && v1 > 0
                ? Math.round((diff / v1) * 100)
                : null;

            return (
              <div
                key={b.id}
                className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center rounded-xl bg-zinc-900/70 border border-zinc-800 p-3"
              >
                <div className="sm:col-span-5">
                  <div className="text-xs font-bold">{b.title}</div>
                  <div className="text-[11px] text-zinc-500">{b.unit}</div>
                </div>
                <div className="sm:col-span-3">
                  <label className="text-[10px] text-zinc-400 block">Week 1</label>
                  <input
                    type="number"
                    value={v1 ?? ""}
                    onChange={(e) =>
                      setWeek1((p) => ({
                        ...p,
                        [key]: e.target.value === "" ? undefined : Number(e.target.value),
                      }))
                    }
                    className="w-full rounded-lg bg-zinc-950 border border-zinc-800 px-2.5 py-1.5 text-xs font-bold"
                  />
                </div>
                <div className="sm:col-span-3">
                  <label className="text-[10px] text-zinc-400 block">Week 8</label>
                  <input
                    type="number"
                    value={v8 ?? ""}
                    onChange={(e) =>
                      setWeek8((p) => ({
                        ...p,
                        [key]: e.target.value === "" ? undefined : Number(e.target.value),
                      }))
                    }
                    className="w-full rounded-lg bg-zinc-950 border border-zinc-800 px-2.5 py-1.5 text-xs font-bold"
                  />
                </div>
                <div className="sm:col-span-1 text-right">
                  {diff !== null && (
                    <span
                      className={`text-xs font-black ${
                        diff >= 0 ? "text-lime-400" : "text-rose-400"
                      }`}
                    >
                      {diff >= 0 ? `+${diff}` : diff}
                      {pct !== null ? ` (${pct}%)` : ""}
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Body Measurements */}
      <section className="rounded-2xl border border-zinc-800 bg-[#131318] p-5 space-y-4">
        <h2 className="text-lg font-black flex items-center gap-2">
          <Ruler className="w-5 h-5 text-lime-400" />
          Body Measurements
        </h2>

        {weightPoints.length >= 2 && (
          <div className="rounded-xl bg-zinc-900/70 border border-zinc-800 p-3">
            <div className="text-[11px] text-zinc-400 mb-2">
              Weight Trend ({weightUnit}):{" "}
              {kgToDisplay(weightPoints[0].weightKg!, weightUnit)} →{" "}
              {kgToDisplay(
                weightPoints[weightPoints.length - 1].weightKg!,
                weightUnit
              )}{" "}
              {weightUnit}
            </div>
            <div className="flex items-end gap-2 h-16">
              {weightPoints.map((pt) => {
                const min = Math.min(...weightPoints.map((x) => x.weightKg!));
                const max = Math.max(...weightPoints.map((x) => x.weightKg!));
                const span = Math.max(1, max - min);
                const h = 25 + ((pt.weightKg! - min) / span) * 75;
                return (
                  <div key={pt._id} className="flex-1 flex flex-col items-center gap-1">
                    <div
                      style={{ height: `${h}%` }}
                      className="w-full max-w-[28px] rounded-t-md bg-lime-400/70"
                      title={`W${pt.week}: ${kgToDisplay(pt.weightKg!, weightUnit)} ${weightUnit}`}
                    />
                    <span className="text-[10px] text-zinc-500">W{pt.week}</span>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        <form onSubmit={addMeasurement} className="grid grid-cols-2 sm:grid-cols-7 gap-2">
          <select
            value={mForm.week}
            onChange={(e) => setMForm((p) => ({ ...p, week: Number(e.target.value) }))}
            className="rounded-xl bg-zinc-900 border border-zinc-800 px-2.5 py-2 text-xs font-bold"
          >
            {Array.from({ length: Math.max(8, totalWeeks) }, (_, i) => i + 1).map((w) => (
              <option key={w} value={w}>
                W{w}
              </option>
            ))}
          </select>
          <input
            type="number"
            step="0.1"
            placeholder="Weight (kg)"
            value={mForm.weightKg}
            onChange={(e) => setMForm((p) => ({ ...p, weightKg: e.target.value }))}
            className="rounded-xl bg-zinc-900 border border-zinc-800 px-2.5 py-2 text-xs"
          />
          <input
            type="number"
            step="0.1"
            placeholder="Waist (cm)"
            value={mForm.waistCm}
            onChange={(e) => setMForm((p) => ({ ...p, waistCm: e.target.value }))}
            className="rounded-xl bg-zinc-900 border border-zinc-800 px-2.5 py-2 text-xs"
          />
          <input
            type="number"
            step="0.1"
            placeholder="Chest (cm)"
            value={mForm.chestCm}
            onChange={(e) => setMForm((p) => ({ ...p, chestCm: e.target.value }))}
            className="rounded-xl bg-zinc-900 border border-zinc-800 px-2.5 py-2 text-xs"
          />
          <input
            type="number"
            step="0.1"
            placeholder="Arms (cm)"
            value={mForm.armsCm}
            onChange={(e) => setMForm((p) => ({ ...p, armsCm: e.target.value }))}
            className="rounded-xl bg-zinc-900 border border-zinc-800 px-2.5 py-2 text-xs"
          />
          <input
            type="number"
            step="0.1"
            placeholder="Thighs (cm)"
            value={mForm.thighsCm}
            onChange={(e) => setMForm((p) => ({ ...p, thighsCm: e.target.value }))}
            className="rounded-xl bg-zinc-900 border border-zinc-800 px-2.5 py-2 text-xs"
          />
          <button
            type="submit"
            className="col-span-2 sm:col-span-1 rounded-xl bg-[#FF4D2D] text-white text-xs font-bold py-2 flex items-center justify-center gap-1"
          >
            <Plus className="w-3.5 h-3.5" />
            Add
          </button>
        </form>

        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="text-zinc-500 border-b border-zinc-800">
              <tr>
                <th className="py-2 pr-3">Week</th>
                <th className="py-2 pr-3">Weight</th>
                <th className="py-2 pr-3">Waist</th>
                <th className="py-2 pr-3">Chest</th>
                <th className="py-2 pr-3">Arms</th>
                <th className="py-2 pr-3">Thighs</th>
                <th className="py-2"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-800/70">
              {measurements.map((m) => (
                <tr key={m._id}>
                  <td className="py-2 pr-3 font-bold">W{m.week}</td>
                  <td className="py-2 pr-3">
                    {typeof m.weightKg === "number"
                      ? `${kgToDisplay(m.weightKg, weightUnit)} ${weightUnit}`
                      : "—"}
                  </td>
                  <td className="py-2 pr-3">{m.waistCm ?? "—"}</td>
                  <td className="py-2 pr-3">{m.chestCm ?? "—"}</td>
                  <td className="py-2 pr-3">{m.armsCm ?? "—"}</td>
                  <td className="py-2 pr-3">{m.thighsCm ?? "—"}</td>
                  <td className="py-2 text-right">
                    <button
                      type="button"
                      onClick={() => deleteMeasurement(m._id)}
                      className="text-zinc-500 hover:text-rose-400"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Workout History & Recap Share Cards */}
      {sessions.length > 0 && (
        <section className="rounded-2xl border border-zinc-800 bg-[#131318] p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-lg font-black">Workout History &amp; Recaps</h2>
              <p className="text-[11px] text-zinc-500">
                Export 1-tap PNG workout summary cards or remove individual logged sessions
              </p>
            </div>
            {sessions.length > 6 && (
              <button
                type="button"
                onClick={() => setShowAllSessions((v) => !v)}
                className="px-3 py-1.5 rounded-lg border border-zinc-700 bg-zinc-900 hover:bg-zinc-800 text-xs font-bold text-zinc-300"
              >
                {showAllSessions ? "Show Recent (6)" : `Show All (${sessions.length})`}
              </button>
            )}
          </div>
          <div className="grid sm:grid-cols-2 gap-2.5">
            {(showAllSessions
              ? [...sessions].reverse()
              : [...sessions].slice(-6).reverse()
            ).map((s, idx) => {
              const rowKey =
                s._id ||
                `${s.programKey || "transform8"}-${s.cycleNumber || 1}-${s.week}-${s.dayId}-${idx}`;
              const isDeleting =
                deletingKey ===
                (s._id ||
                  `${s.programKey || "transform8"}:${s.cycleNumber || 1}:${s.week}:${s.dayId}`);
              return (
                <div
                  key={rowKey}
                  className="rounded-xl bg-zinc-900/70 border border-zinc-800 p-3 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-bold truncate">
                      W{s.week} · Day {s.dayId}
                      {s.programKey ? ` (${s.programKey})` : ""}
                      {s.completed === false ? " · Draft" : ""}
                    </div>
                    <div className="text-[11px] text-zinc-400">
                      {s.sessionDate}
                      {s.durationMinutes ? ` · ${s.durationMinutes} min` : ""}
                      {s.sessionRpe ? ` · RPE ${s.sessionRpe}` : ""}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => openWorkoutRecapShareCard(s)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs font-bold"
                      title="Share Workout Recap Card"
                    >
                      <Share2 className="w-3.5 h-3.5 text-lime-400" />
                      Recap
                    </button>
                    <button
                      type="button"
                      disabled={isDeleting}
                      onClick={() => deleteWorkoutSession(s)}
                      className="p-1.5 rounded-lg bg-zinc-800 hover:bg-rose-900/60 text-zinc-400 hover:text-rose-300 disabled:opacity-50"
                      title="Delete workout session"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Personal Records */}
      <section className="rounded-2xl border border-zinc-800 bg-[#131318] p-5 space-y-3">
        <h2 className="text-lg font-black">Personal Records (PRs)</h2>
        {prs.length === 0 ? (
          <p className="text-xs text-zinc-500">
            Complete workout sessions to see your auto-detected Personal Records here.
          </p>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {prs.map((pr) => (
              <div
                key={pr.exerciseId}
                className="rounded-xl bg-zinc-900/70 border border-zinc-800 p-3 flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <div className="text-xs font-bold truncate">{pr.exerciseName}</div>
                  <div className="text-[11px] text-zinc-500">{pr.date}</div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <div className="text-right">
                    {pr.maxWeightKg > 0 ? (
                      <>
                        <div className="text-sm font-black text-lime-400">
                          {kgToDisplay(pr.maxWeightKg, weightUnit)} {weightUnit}
                        </div>
                        <div className="text-[11px] text-zinc-400">{pr.maxReps} reps</div>
                      </>
                    ) : pr.maxDurationSec && pr.maxDurationSec > 0 ? (
                      <div className="text-sm font-black text-lime-400">
                        {pr.maxDurationSec}s hold
                      </div>
                    ) : (
                      <div className="text-sm font-black text-lime-400">
                        {pr.maxReps} reps
                      </div>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => openPrShareCard(pr)}
                    className="p-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-300"
                    title="Share PR Card"
                  >
                    <Share2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {sharePayload && (
        <ShareSummaryCardModal
          payload={sharePayload}
          onClose={() => setSharePayload(null)}
        />
      )}
    </div>
  );
}
