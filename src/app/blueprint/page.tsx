"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  BookOpen,
  Search,
  CheckCircle2,
  Flame,
  ShieldAlert,
  Utensils,
  Droplets,
  Moon,
  Wheat,
  Home as HomeIcon,
  Building2,
  Trophy,
  Play,
} from "lucide-react";
import {
  PHASES,
  WARMUP_ITEMS,
  COOLDOWN_ITEMS,
  RETEST_BENCHMARKS,
} from "@/lib/program-data";
import {
  BLUEPRINT_FIVE_STEPS,
  BLUEPRINT_KIT_GUIDE,
  BLUEPRINT_NUTRITION_HABITS,
  BLUEPRINT_PROGRESSION_RULES,
  BLUEPRINT_RPE_SCALE,
} from "@/lib/blueprint-content";

export default function BlueprintHubPage() {
  const [query, setQuery] = useState("");
  const q = query.trim().toLowerCase();

  const matches = useMemo(() => {
    const check = (...texts: string[]) =>
      !q || texts.some((t) => t.toLowerCase().includes(q));

    return {
      steps: BLUEPRINT_FIVE_STEPS.filter((s) => check(s.title, s.detail)),
      phases: PHASES.filter((p) =>
        check(p.code, p.name, p.rpeDescription, p.note, p.reps)
      ),
      rpe: BLUEPRINT_RPE_SCALE.filter((r) =>
        check(r.rpe, r.label, r.rir, r.description)
      ),
      rules: BLUEPRINT_PROGRESSION_RULES.filter((r) => check(r.title, r.detail)),
      habits: BLUEPRINT_NUTRITION_HABITS.filter((h) =>
        check(h.title, h.target, h.detail)
      ),
      warmup: WARMUP_ITEMS.filter((w) => check(w.name, w.cue)),
      cooldown: COOLDOWN_ITEMS.filter((c) => check(c.name, c.cue)),
    };
  }, [q]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-black tracking-tight flex items-center gap-2">
            <BookOpen className="w-6 h-6 text-[#FF4D2D]" />
            8Shift &amp; TRANSFORM8 Blueprint Hub
          </h1>
          <p className="text-xs text-zinc-400 mt-1">
            Interactive training system manual: 4-phase progression, RPE guide, progression rules, warm-up/cool-down, and nutrition pillars.
          </p>
        </div>

        <Link
          href="/progress"
          className="px-3.5 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-xs font-bold inline-flex items-center gap-1.5"
        >
          <Trophy className="w-4 h-4 text-[#FF4D2D]" />
          Open Analytics &amp; Export
        </Link>
      </div>

      {/* Search Bar */}
      <div className="relative">
        <Search className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search blueprint topics (e.g. RPE, 2-for-2, eccentric, protein, retest, warm-up)..."
          className="w-full rounded-xl bg-[#131318] border border-zinc-800 pl-10 pr-4 py-2.5 text-sm placeholder:text-zinc-500 focus:border-[#FF4D2D] outline-none"
        />
      </div>

      {/* 5-Step System */}
      {matches.steps.length > 0 && (
        <section className="rounded-2xl border border-zinc-800 bg-[#131318] p-5 space-y-3">
          <div className="text-[11px] font-black uppercase tracking-wider text-[#FF4D2D]">
            01 · How the System Works
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {matches.steps.map((s) => (
              <div
                key={s.step}
                className="rounded-xl bg-zinc-900/70 border border-zinc-800 p-3.5 space-y-1.5"
              >
                <div className="text-xs font-black text-lime-400">
                  STEP {s.step}
                </div>
                <div className="text-sm font-bold text-white">{s.title}</div>
                <p className="text-xs text-zinc-400 leading-relaxed">{s.detail}</p>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* 4-Phase Progression Table */}
      {matches.phases.length > 0 && (
        <section className="rounded-2xl border border-zinc-800 bg-[#131318] p-5 space-y-3">
          <div className="text-[11px] font-black uppercase tracking-wider text-[#FF4D2D]">
            02 · 4-Phase Periodization (8 Weeks)
          </div>
          <div className="grid sm:grid-cols-2 gap-3">
            {matches.phases.map((p) => (
              <div
                key={p.id}
                className="rounded-xl bg-zinc-900/70 border border-zinc-800 p-4 space-y-2"
              >
                <div className="flex items-center justify-between">
                  <span className="text-sm font-black text-white">
                    {p.code} · {p.name}
                  </span>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#FF4D2D]/15 text-[#FF4D2D]">
                    Weeks {p.weeks[0]}–{p.weeks[1]}
                  </span>
                </div>
                <div className="grid grid-cols-4 gap-1.5 text-[11px]">
                  <div className="rounded-lg bg-zinc-950 border border-zinc-800 p-2">
                    <div className="text-zinc-500">Sets</div>
                    <div className="font-bold">{p.sets}</div>
                  </div>
                  <div className="rounded-lg bg-zinc-950 border border-zinc-800 p-2">
                    <div className="text-zinc-500">Reps</div>
                    <div className="font-bold">{p.reps}</div>
                  </div>
                  <div className="rounded-lg bg-zinc-950 border border-zinc-800 p-2">
                    <div className="text-zinc-500">Rest</div>
                    <div className="font-bold">{p.restLabel}</div>
                  </div>
                  <div className="rounded-lg bg-zinc-950 border border-zinc-800 p-2">
                    <div className="text-zinc-500">RPE</div>
                    <div className="font-bold text-lime-400">{p.rpe}</div>
                  </div>
                </div>
                <p className="text-xs text-zinc-400">{p.note}</p>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Home vs Gym Equipment Guide */}
      <section className="grid sm:grid-cols-2 gap-3">
        <div className="rounded-2xl border border-lime-500/30 bg-lime-500/5 p-4 space-y-1.5">
          <div className="text-xs font-black text-lime-300 flex items-center gap-1.5">
            <HomeIcon className="w-4 h-4" />
            {BLUEPRINT_KIT_GUIDE.home.title}
          </div>
          <p className="text-xs text-zinc-300 leading-relaxed">
            {BLUEPRINT_KIT_GUIDE.home.summary}
          </p>
        </div>
        <div className="rounded-2xl border border-[#FF4D2D]/30 bg-[#FF4D2D]/5 p-4 space-y-1.5">
          <div className="text-xs font-black text-[#FF4D2D] flex items-center gap-1.5">
            <Building2 className="w-4 h-4" />
            {BLUEPRINT_KIT_GUIDE.gym.title}
          </div>
          <p className="text-xs text-zinc-300 leading-relaxed">
            {BLUEPRINT_KIT_GUIDE.gym.summary}
          </p>
        </div>
      </section>

      {/* RPE Scale + Progression Rules */}
      <div className="grid lg:grid-cols-2 gap-4">
        {matches.rpe.length > 0 && (
          <section className="rounded-2xl border border-zinc-800 bg-[#131318] p-5 space-y-3">
            <div className="text-[11px] font-black uppercase tracking-wider text-[#FF4D2D] flex items-center gap-1.5">
              <Flame className="w-3.5 h-3.5" />
              03 · Effort Control (RPE &amp; RIR)
            </div>
            <div className="space-y-2">
              {matches.rpe.map((row) => (
                <div
                  key={row.rpe}
                  className="flex items-start justify-between gap-3 rounded-xl bg-zinc-900/70 border border-zinc-800 p-3 text-xs"
                >
                  <div>
                    <span className="font-black text-white">RPE {row.rpe}</span>
                    <span className="text-zinc-400 ml-2">({row.rir})</span>
                    <p className="text-zinc-400 mt-0.5">{row.description}</p>
                  </div>
                  <span className="px-2 py-0.5 rounded bg-zinc-800 text-[10px] font-bold shrink-0">
                    {row.label}
                  </span>
                </div>
              ))}
            </div>
          </section>
        )}

        {matches.rules.length > 0 && (
          <section className="rounded-2xl border border-zinc-800 bg-[#131318] p-5 space-y-3">
            <div className="text-[11px] font-black uppercase tracking-wider text-lime-400 flex items-center gap-1.5">
              <ShieldAlert className="w-3.5 h-3.5" />
              04 · 4 Progression &amp; Injury Rules
            </div>
            <div className="space-y-2.5">
              {matches.rules.map((r) => (
                <div
                  key={r.id}
                  className="rounded-xl bg-zinc-900/70 border border-zinc-800 p-3 space-y-1"
                >
                  <div className="text-xs font-black text-white flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5 text-lime-400" />
                    {r.title}
                  </div>
                  <p className="text-xs text-zinc-400 leading-relaxed">{r.detail}</p>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>

      {/* Warm-Up & Cool-Down Reference */}
      {(matches.warmup.length > 0 || matches.cooldown.length > 0) && (
        <div className="grid md:grid-cols-2 gap-4">
          <section className="rounded-2xl border border-zinc-800 bg-[#131318] p-5 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-black uppercase tracking-wider text-amber-400">
                05 · Mandatory 5-Min Warm-Up
              </span>
              <Link
                href="/workout/A"
                className="text-[11px] font-bold text-[#FF4D2D] inline-flex items-center gap-1 hover:underline"
              >
                <Play className="w-3 h-3" /> Run in Player
              </Link>
            </div>
            <div className="space-y-2">
              {matches.warmup.map((w) => (
                <div
                  key={w.id}
                  className="rounded-xl bg-zinc-900/70 border border-zinc-800 p-3 text-xs"
                >
                  <div className="flex justify-between font-bold text-white">
                    <span>
                      {w.order}. {w.name}
                    </span>
                    <span className="text-amber-300">{w.durationOrReps}</span>
                  </div>
                  <p className="text-zinc-400 mt-1">{w.cue}</p>
                </div>
              ))}
            </div>
          </section>

          <section className="rounded-2xl border border-zinc-800 bg-[#131318] p-5 space-y-3">
            <div className="text-xs font-black uppercase tracking-wider text-sky-400">
              06 · 4-Min Recovery Cool-Down
            </div>
            <div className="space-y-2">
              {matches.cooldown.map((c) => (
                <div
                  key={c.id}
                  className="rounded-xl bg-zinc-900/70 border border-zinc-800 p-3 text-xs"
                >
                  <div className="flex justify-between font-bold text-white">
                    <span>
                      {c.order}. {c.name}
                    </span>
                    <span className="text-sky-300">{c.durationOrReps}</span>
                  </div>
                  <p className="text-zinc-400 mt-1">{c.cue}</p>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}

      {/* Nutrition Pillars & Week 8 Retest */}
      {matches.habits.length > 0 && (
        <section className="rounded-2xl border border-zinc-800 bg-[#131318] p-5 space-y-3">
          <div className="text-[11px] font-black uppercase tracking-wider text-[#FF4D2D]">
            07 · Daily Nutrition &amp; Recovery Pillars
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {matches.habits.map((h) => {
              const Icon =
                h.id === "protein"
                  ? Utensils
                  : h.id === "carbs"
                  ? Wheat
                  : h.id === "water"
                  ? Droplets
                  : Moon;
              return (
                <div
                  key={h.id}
                  className="rounded-xl bg-zinc-900/70 border border-zinc-800 p-3.5 space-y-1.5 text-xs"
                >
                  <div className="font-bold text-white flex items-center gap-1.5">
                    <Icon className="w-4 h-4 text-[#FF4D2D]" />
                    {h.title}
                  </div>
                  <div className="text-[10px] font-semibold text-lime-400">
                    {h.target}
                  </div>
                  <p className="text-zinc-400 leading-relaxed">{h.detail}</p>
                </div>
              );
            })}
          </div>
        </section>
      )}

      <section className="rounded-2xl border border-lime-500/30 bg-lime-500/5 p-5 space-y-2">
        <div className="text-xs font-black uppercase tracking-wider text-lime-300">
          08 · Week 1 Baseline &amp; Week 8 Taper Retest
        </div>
        <p className="text-xs text-zinc-300">
          Record these four benchmarks before Day 1, then retest under identical conditions in Week 8 after tapering volume by 50%:
        </p>
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-2 pt-1">
          {RETEST_BENCHMARKS.map((b) => (
            <div
              key={b.id}
              className="rounded-xl bg-zinc-950 border border-zinc-800 px-3 py-2 text-xs"
            >
              <div className="font-bold text-white">{b.title}</div>
              <div className="text-[11px] text-zinc-500">{b.unit}</div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
