"use client";

import React, { useEffect, useState } from "react";
import {
  Trophy,
  Ruler,
  TrendingUp,
  Plus,
  Trash2,
  Save,
  AlertTriangle,
} from "lucide-react";
import { useApp } from "@/context/AppContext";
import { RETEST_BENCHMARKS } from "@/lib/program-data";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import { kgToDisplay } from "@/lib/units";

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
  const { firebaseUser, weightUnit, authFetch, loginWithGoogle } = useApp();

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

  const [prs, setPrs] = useState<PrEntry[]>([]);
  const [alerts, setAlerts] = useState<{ exerciseId: string; exerciseName: string }[]>([]);

  useEffect(() => {
    if (!firebaseUser) return;
    authFetch("/api/benchmarks")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.week1) setWeek1(d.week1);
        if (d?.week8) setWeek8(d.week8);
      })
      .catch(() => {});

    authFetch("/api/measurements")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.measurements) setMeasurements(d.measurements);
      })
      .catch(() => {});

    authFetch("/api/sessions")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.prs) setPrs(d.prs);
        if (d?.twoForTwoAlerts) setAlerts(d.twoForTwoAlerts);
      })
      .catch(() => {});
  }, [firebaseUser, authFetch]);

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
    if (!firebaseUser) return;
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
    await authFetch(`/api/measurements?id=${id}`, { method: "DELETE" });
    setMeasurements((prev) => prev.filter((m) => m._id !== id));
  }

  if (!firebaseUser) {
    return (
      <div className="rounded-2xl border border-zinc-800 bg-[#131318] p-8 text-center space-y-3">
        <TrendingUp className="w-10 h-10 text-[#FF4D2D] mx-auto" />
        <h1 className="text-xl font-black">Progress</h1>
        <p className="text-xs text-zinc-400">
          Sign in with Google to track your Week 1 vs Week 8 Retest, Body Measurements, and PRs.
        </p>
        <button
          onClick={loginWithGoogle}
          className="px-5 py-2.5 rounded-xl bg-[#FF4D2D] text-white text-xs font-bold"
        >
          Continue with Google
        </button>
      </div>
    );
  }

  const benchmarkKeyMap = {
    pushups_60s: "pushups60s",
    squats_60s: "squats60s",
    plank_max_sec: "plankMaxSec",
    row_8rm_kg: "row8rmKg",
  } as const;

  const weightPoints = measurements.filter((m) => typeof m.weightKg === "number");

  return (
    <ProtectedRoute>
      <div className="space-y-6">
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
                >
                  {a.exerciseName}
                </span>
              ))}
            </div>
          </section>
        )}

        {/* Week 1 vs Week 8 Retest */}
        <section className="rounded-2xl border border-zinc-800 bg-[#131318] p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-black flex items-center gap-2">
              <Trophy className="w-5 h-5 text-[#FF4D2D]" />
              Week 1 vs Week 8 Retest
            </h2>
            <div className="flex gap-2">
              <button
                onClick={() => saveBenchmarks("week1")}
                disabled={savingBench}
                className="px-3 py-1.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-xs font-bold flex items-center gap-1"
              >
                <Save className="w-3.5 h-3.5" />
                Save Week 1
              </button>
              <button
                onClick={() => saveBenchmarks("week8")}
                disabled={savingBench}
                className="px-3 py-1.5 rounded-xl bg-[#FF4D2D] hover:bg-[#ff6245] text-white text-xs font-bold flex items-center gap-1"
              >
                <Save className="w-3.5 h-3.5" />
                Save Week 8
              </button>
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

          {/* Mini Weight Trend */}
          {weightPoints.length >= 2 && (
            <div className="rounded-xl bg-zinc-900/70 border border-zinc-800 p-3">
              <div className="text-[11px] text-zinc-400 mb-2">
                Weight Trend (kg): {weightPoints[0].weightKg} →{" "}
                {weightPoints[weightPoints.length - 1].weightKg} kg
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
                        title={`W${pt.week}: ${pt.weightKg} kg`}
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
              {Array.from({ length: 8 }, (_, i) => i + 1).map((w) => (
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
                    <td className="py-2 pr-3">{m.weightKg ?? "—"} kg</td>
                    <td className="py-2 pr-3">{m.waistCm ?? "—"}</td>
                    <td className="py-2 pr-3">{m.chestCm ?? "—"}</td>
                    <td className="py-2 pr-3">{m.armsCm ?? "—"}</td>
                    <td className="py-2 pr-3">{m.thighsCm ?? "—"}</td>
                    <td className="py-2 text-right">
                      <button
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
                  className="rounded-xl bg-zinc-900/70 border border-zinc-800 p-3 flex items-center justify-between"
                >
                  <div>
                    <div className="text-xs font-bold">{pr.exerciseName}</div>
                    <div className="text-[11px] text-zinc-500">{pr.date}</div>
                  </div>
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
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </ProtectedRoute>
  );
}
