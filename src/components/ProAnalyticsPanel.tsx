"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Activity,
  BarChart3,
  CalendarDays,
  Clock,
  Flame,
  TrendingUp,
  ShieldAlert,
  CheckCircle2,
  Zap,
} from "lucide-react";
import {
  computeProAnalytics,
  type AnalyticsSessionInput,
} from "@/lib/analytics";
import { kgToDisplay, type WeightUnit } from "@/lib/units";
import type { ExperienceLevel } from "@/models/UserProfile";
import type { IProgramDay } from "@/models/ProgramTemplate";
import type { GuestHabitEntry } from "@/lib/offline-store";
import { MuscleBodyMap } from "@/components/MuscleBodyMap";

interface ProAnalyticsPanelProps {
  sessions: AnalyticsSessionInput[];
  experienceLevel: ExperienceLevel;
  weightUnit: WeightUnit;
  programDays?: IProgramDay[];
  habits?: GuestHabitEntry[];
}

export function ProAnalyticsPanel({
  sessions,
  experienceLevel,
  weightUnit,
  programDays = [],
  habits = [],
}: ProAnalyticsPanelProps) {
  const [nowMs, setNowMs] = useState(0);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) setNowMs(Date.now());
    });
    return () => {
      active = false;
    };
  }, []);

  const summary = useMemo(
    () =>
      computeProAnalytics({
        sessions,
        experienceLevel,
        programDays,
        habits,
        nowMs,
      }),
    [sessions, experienceLevel, programDays, habits, nowMs]
  );

  const [selectedExId, setSelectedExId] = useState<string>("");

  const activeE1rm = useMemo(() => {
    if (summary.e1rmList.length === 0) return null;
    return (
      summary.e1rmList.find((e) => e.exerciseId === selectedExId) ||
      summary.e1rmList[0]
    );
  }, [summary.e1rmList, selectedExId]);

  const maxMuscleBar = Math.max(
    18,
    ...summary.weeklyMuscleVolume.map((m) => Math.max(m.latestWeekSets, m.mrv))
  );

  // Build heatmap columns (12 weeks x 7 days)
  const heatmapWeeks = useMemo(() => {
    const cols: typeof summary.heatmap[] = [];
    for (let i = 0; i < summary.heatmap.length; i += 7) {
      cols.push(summary.heatmap.slice(i, i + 7));
    }
    return cols;
  }, [summary]);

  // Build SVG polyline geometry for activeE1rm
  const e1rmChart = useMemo(() => {
    if (!activeE1rm || activeE1rm.points.length === 0) return null;
    const pts = activeE1rm.points;
    const values = pts.map((p) => kgToDisplay(p.e1rmKg, weightUnit));
    const minVal = Math.min(...values);
    const maxVal = Math.max(...values);
    const span = Math.max(2, maxVal - minVal);
    const width = 420;
    const height = 120;
    const padX = 16;
    const padY = 14;

    const coords = pts.map((p, idx) => {
      const x =
        pts.length === 1
          ? width / 2
          : padX + (idx / (pts.length - 1)) * (width - padX * 2);
      const val = kgToDisplay(p.e1rmKg, weightUnit);
      const y =
        height - padY - ((val - minVal) / span) * (height - padY * 2);
      return { x, y, val, date: p.date, week: p.week };
    });

    const polyPoints = coords.map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(" ");
    return { width, height, coords, polyPoints };
  }, [activeE1rm, weightUnit]);

  const tonnageDisplay = kgToDisplay(summary.overview.totalTonnageKg, weightUnit);

  return (
    <section className="space-y-4">
      {/* Recovery, Readiness & MRV Deload Banner */}
      <div
        className={`rounded-2xl border p-4 flex flex-wrap items-center justify-between gap-3 ${
          summary.readinessAlert.level === "deload"
            ? "border-rose-500/40 bg-rose-500/10"
            : summary.readinessAlert.level === "caution"
            ? "border-amber-500/40 bg-amber-500/10"
            : "border-lime-400/30 bg-lime-400/5"
        }`}
      >
        <div className="space-y-1">
          <div
            className={`text-xs font-black uppercase tracking-wider flex items-center gap-1.5 ${
              summary.readinessAlert.level === "deload"
                ? "text-rose-300"
                : summary.readinessAlert.level === "caution"
                ? "text-amber-300"
                : "text-lime-300"
            }`}
          >
            {summary.readinessAlert.level === "optimal" ? (
              <CheckCircle2 className="w-3.5 h-3.5" />
            ) : (
              <ShieldAlert className="w-3.5 h-3.5" />
            )}
            <span>{summary.readinessAlert.title}</span>
          </div>
          <p className="text-xs text-zinc-300">{summary.readinessAlert.detail}</p>
          {summary.readinessAlert.reasons.length > 0 && (
            <div className="flex flex-wrap gap-1.5 pt-0.5">
              {summary.readinessAlert.reasons.map((r) => (
                <span
                  key={r}
                  className="px-2 py-0.5 rounded-md bg-zinc-900/90 border border-zinc-800 text-[10px] font-semibold text-zinc-300"
                >
                  {r}
                </span>
              ))}
            </div>
          )}
        </div>
        {summary.readinessAlert.level !== "optimal" && (
          <Link
            href="/programs?tab=express&goal=mobility&minutes=20"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-zinc-900 border border-zinc-700 hover:border-lime-400 text-xs font-bold text-lime-300 shrink-0"
          >
            <Zap className="w-3.5 h-3.5" />
            Express Recovery Session
          </Link>
        )}
      </div>

      {/* KPI Summary Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
        <div className="rounded-2xl border border-zinc-800 bg-[#131318] p-3.5">
          <div className="text-[10px] uppercase font-bold text-zinc-500">
            Workouts
          </div>
          <div className="text-xl font-black text-white mt-0.5">
            {summary.overview.totalWorkouts}
          </div>
        </div>
        <div className="rounded-2xl border border-zinc-800 bg-[#131318] p-3.5">
          <div className="text-[10px] uppercase font-bold text-zinc-500">
            Hard Sets
          </div>
          <div className="text-xl font-black text-lime-400 mt-0.5">
            {summary.overview.totalHardSets}
          </div>
        </div>
        <div className="rounded-2xl border border-zinc-800 bg-[#131318] p-3.5">
          <div className="text-[10px] uppercase font-bold text-zinc-500">
            Total Tonnage
          </div>
          <div className="text-xl font-black text-white mt-0.5">
            {tonnageDisplay.toLocaleString()}{" "}
            <span className="text-xs text-zinc-500">{weightUnit}</span>
          </div>
        </div>
        <div className="rounded-2xl border border-zinc-800 bg-[#131318] p-3.5">
          <div className="text-[10px] uppercase font-bold text-zinc-500 flex items-center gap-1">
            <Flame className="w-3 h-3 text-[#FF4D2D]" />
            Week Streak
          </div>
          <div className="text-xl font-black text-[#FF4D2D] mt-0.5">
            {summary.overview.currentWeeklyStreak}w
            <span className="text-[11px] font-semibold text-zinc-500 ml-1">
              (best {summary.overview.bestWeeklyStreak}w)
            </span>
          </div>
        </div>
        <div className="rounded-2xl border border-zinc-800 bg-[#131318] p-3.5">
          <div className="text-[10px] uppercase font-bold text-zinc-500 flex items-center gap-1">
            <Clock className="w-3 h-3 text-sky-400" />
            Avg Session
          </div>
          <div className="text-xl font-black text-white mt-0.5">
            {summary.overview.avgDurationMin || "—"}{" "}
            {summary.overview.avgDurationMin > 0 && (
              <span className="text-xs text-zinc-500">min</span>
            )}
          </div>
        </div>
        <div className="rounded-2xl border border-zinc-800 bg-[#131318] p-3.5">
          <div className="text-[10px] uppercase font-bold text-zinc-500 flex items-center gap-1">
            <Activity className="w-3 h-3 text-amber-400" />
            Avg RPE
          </div>
          <div className="text-xl font-black text-amber-300 mt-0.5">
            {summary.overview.avgRpe || "—"}
          </div>
        </div>
      </div>

      {/* Stage-Calibrated Weekly Muscle Volume & e1RM Curve */}
      <div className="grid lg:grid-cols-2 gap-4">
        {/* Muscle Volume Landmarks */}
        <div className="rounded-2xl border border-zinc-800 bg-[#131318] p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-black flex items-center gap-2">
                <BarChart3 className="w-4 h-4 text-[#FF4D2D]" />
                Weekly Hard Sets vs Stage Targets
              </h2>
              <p className="text-[11px] text-zinc-400 mt-0.5">
                Week {summary.latestWeek} · {summary.landmarkLabel}
              </p>
            </div>
          </div>

          <MuscleBodyMap
            mode="analytics"
            volumes={summary.weeklyMuscleVolume}
          />

          <div className="space-y-2.5 pt-1 border-t border-zinc-800/70">
            {summary.weeklyMuscleVolume.map((bar) => {
              const fillPct = Math.min(100, (bar.latestWeekSets / maxMuscleBar) * 100);
              const mavStartPct = (bar.mavLow / maxMuscleBar) * 100;
              const mavWidthPct = ((bar.mavHigh - bar.mavLow) / maxMuscleBar) * 100;
              const barColor =
                bar.zone === "optimal"
                  ? "bg-lime-400"
                  : bar.zone === "high"
                  ? "bg-amber-400"
                  : "bg-[#FF4D2D]";

              return (
                <div key={bar.muscle} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-zinc-200">{bar.muscle}</span>
                    <span className="text-[11px] text-zinc-400">
                      <span className="font-black text-white">
                        {bar.latestWeekSets}
                      </span>{" "}
                      sets (avg {bar.avgWeeklySets}) · target {bar.mavLow}–{bar.mavHigh}
                    </span>
                  </div>
                  <div className="relative h-2.5 rounded-full bg-zinc-900 border border-zinc-800 overflow-hidden">
                    {/* Optimal target zone highlight */}
                    <div
                      style={{
                        left: `${mavStartPct}%`,
                        width: `${mavWidthPct}%`,
                      }}
                      className="absolute inset-y-0 bg-lime-400/15 border-x border-lime-400/30"
                      title={`Optimal zone: ${bar.mavLow}-${bar.mavHigh} sets/week`}
                    />
                    <div
                      style={{ width: `${fillPct}%` }}
                      className={`h-full rounded-full transition-all ${barColor}`}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Estimated 1RM Progression Curve */}
        <div className="rounded-2xl border border-zinc-800 bg-[#131318] p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-black flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-lime-400" />
                Estimated 1RM Progression
              </h2>
              <p className="text-[11px] text-zinc-400 mt-0.5">
                Epley e1RM curve across weighted sessions
              </p>
            </div>
            {summary.e1rmList.length > 0 && activeE1rm && (
              <select
                value={activeE1rm.exerciseId}
                onChange={(e) => setSelectedExId(e.target.value)}
                className="max-w-[200px] rounded-xl bg-zinc-900 border border-zinc-700 px-2.5 py-1.5 text-xs font-bold"
              >
                {summary.e1rmList.map((ex) => (
                  <option key={ex.exerciseId} value={ex.exerciseId}>
                    {ex.exerciseName}
                  </option>
                ))}
              </select>
            )}
          </div>

          {!activeE1rm || !e1rmChart ? (
            <div className="rounded-xl bg-zinc-900/60 border border-zinc-800 p-6 text-center text-xs text-zinc-500">
              Log weighted sets to plot your estimated 1RM progression curve here.
            </div>
          ) : (
            <div className="space-y-2.5">
              <div className="grid grid-cols-3 gap-2 text-xs">
                <div className="rounded-xl bg-zinc-900/70 border border-zinc-800 p-2.5">
                  <div className="text-[10px] text-zinc-500">Start e1RM</div>
                  <div className="font-black text-zinc-200">
                    {kgToDisplay(activeE1rm.startKg, weightUnit)} {weightUnit}
                  </div>
                </div>
                <div className="rounded-xl bg-zinc-900/70 border border-zinc-800 p-2.5">
                  <div className="text-[10px] text-zinc-500">Peak e1RM</div>
                  <div className="font-black text-lime-400">
                    {kgToDisplay(activeE1rm.peakKg, weightUnit)} {weightUnit}
                  </div>
                </div>
                <div className="rounded-xl bg-zinc-900/70 border border-zinc-800 p-2.5">
                  <div className="text-[10px] text-zinc-500">Change</div>
                  <div
                    className={`font-black ${
                      activeE1rm.deltaPct >= 0 ? "text-lime-400" : "text-rose-400"
                    }`}
                  >
                    {activeE1rm.deltaPct >= 0 ? `+${activeE1rm.deltaPct}%` : `${activeE1rm.deltaPct}%`}
                  </div>
                </div>
              </div>

              <div className="rounded-xl bg-zinc-950 border border-zinc-800 p-3">
                <svg
                  viewBox={`0 0 ${e1rmChart.width} ${e1rmChart.height}`}
                  className="w-full h-32 overflow-visible"
                >
                  <polyline
                    fill="none"
                    stroke="#A3E635"
                    strokeWidth="2.5"
                    strokeLinejoin="round"
                    strokeLinecap="round"
                    points={e1rmChart.polyPoints}
                  />
                  {e1rmChart.coords.map((pt, i) => (
                    <g key={`${pt.date}-${i}`}>
                      <circle cx={pt.x} cy={pt.y} r="4" fill="#FF4D2D" stroke="#0A0A0C" strokeWidth="1.5">
                        <title>{`W${pt.week} (${pt.date}): ${pt.val} ${weightUnit} e1RM`}</title>
                      </circle>
                    </g>
                  ))}
                </svg>
                <div className="flex justify-between text-[10px] text-zinc-500 mt-1">
                  <span>{activeE1rm.points[0]?.date}</span>
                  <span>
                    {activeE1rm.points[activeE1rm.points.length - 1]?.date}
                  </span>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Consistency Heatmap + Session Duration / RPE Trends */}
      <div className="grid lg:grid-cols-2 gap-4">
        <div className="rounded-2xl border border-zinc-800 bg-[#131318] p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-black flex items-center gap-2">
                <CalendarDays className="w-4 h-4 text-lime-400" />
                12-Week Consistency Heatmap
              </h2>
              <p className="text-[11px] text-zinc-400 mt-0.5">
                Last 84 days · 7-day habit compliance: {summary.overview.habitAdherence7dPct}%
              </p>
            </div>
            <div className="flex items-center gap-1 text-[10px] text-zinc-500">
              <span>Rest</span>
              <span className="w-2.5 h-2.5 rounded-sm bg-zinc-900 border border-zinc-800" />
              <span className="w-2.5 h-2.5 rounded-sm bg-emerald-950" />
              <span className="w-2.5 h-2.5 rounded-sm bg-lime-400/50" />
              <span className="w-2.5 h-2.5 rounded-sm bg-lime-400" />
              <span className="w-2.5 h-2.5 rounded-sm bg-[#FF4D2D]" />
              <span>Peak</span>
            </div>
          </div>

          <div className="grid grid-cols-12 gap-1.5">
            {heatmapWeeks.map((col, cIdx) => (
              <div key={cIdx} className="space-y-1.5">
                {col.map((cell) => {
                  const color =
                    cell.level === 4
                      ? "bg-[#FF4D2D]"
                      : cell.level === 3
                      ? "bg-lime-400"
                      : cell.level === 2
                      ? "bg-lime-400/55"
                      : cell.level === 1
                      ? "bg-emerald-900/70"
                      : "bg-zinc-900 border border-zinc-800/80";
                  return (
                    <div
                      key={cell.date}
                      className={`h-3.5 rounded-sm ${color}`}
                      title={`${cell.date} (${cell.dayLabel}): ${cell.workouts} workouts, ${cell.hardSets} hard sets, ${cell.habitHits}/4 habits`}
                    />
                  );
                })}
              </div>
            ))}
          </div>
        </div>

        {/* Session Duration & RPE Trend */}
        <div className="rounded-2xl border border-zinc-800 bg-[#131318] p-5 space-y-3">
          <div>
            <h2 className="text-base font-black flex items-center gap-2">
              <Clock className="w-4 h-4 text-sky-400" />
              Session Duration &amp; RPE Trend
            </h2>
            <p className="text-[11px] text-zinc-400 mt-0.5">
              Recent sessions showing duration (min) and effort (RPE)
            </p>
          </div>

          {summary.sessionTrends.length === 0 ? (
            <div className="rounded-xl bg-zinc-900/60 border border-zinc-800 p-6 text-center text-xs text-zinc-500">
              Complete workouts to track your session duration &amp; fatigue trends.
            </div>
          ) : (
            <div className="flex items-end gap-1.5 h-32 pt-4">
              {summary.sessionTrends.map((pt, idx) => {
                const barHeight = pt.durationMinutes
                  ? Math.max(18, Math.min(100, (pt.durationMinutes / 75) * 100))
                  : Math.max(20, Math.min(100, pt.hardSets * 4));
                const rpeColor =
                  pt.avgRpe >= 9
                    ? "bg-[#FF4D2D]"
                    : pt.avgRpe >= 7.5
                    ? "bg-amber-400"
                    : "bg-sky-400";
                return (
                  <div
                    key={`${pt.date}-${pt.dayId}-${idx}`}
                    className="flex-1 min-w-[14px] flex flex-col items-center gap-1"
                    title={`${pt.date} (${pt.label}): ${pt.durationMinutes || "?"} min, RPE ${pt.avgRpe || "?"}, ${pt.hardSets} sets`}
                  >
                    <span className="text-[9px] text-zinc-400 font-bold">
                      {pt.avgRpe > 0 ? pt.avgRpe : ""}
                    </span>
                    <div className="w-full flex items-end justify-center h-20">
                      <div
                        style={{ height: `${barHeight}%` }}
                        className={`w-full max-w-[20px] rounded-t-md ${rpeColor}`}
                      />
                    </div>
                    <span className="text-[9px] text-zinc-500 truncate max-w-full">
                      {pt.label}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
