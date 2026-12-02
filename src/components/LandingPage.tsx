"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  Sparkles,
  LogIn,
  Trophy,
  Library,
  Play,
  ArrowRight,
  Layers,
  Timer,
  TrendingUp,
  CheckCircle2,
} from "lucide-react";
import { useApp } from "@/context/AppContext";
import { MediaPreview } from "@/components/MediaPreview";

interface HeroDemoAsset {
  id: string;
  name: string;
  bodyPart: string;
  equipment: string;
  format: "MP4" | "GIF";
  url: string;
}

const HERO_DEMOS: HeroDemoAsset[] = [
  {
    id: "push-up",
    name: "Push-Up",
    bodyPart: "Chest",
    equipment: "Bodyweight",
    format: "MP4",
    url: "https://res.cloudinary.com/dz4jlx2rr/video/upload/v1796149752/transform8/abs/abs-exercise-001-mp4.mp4",
  },
  {
    id: "db-bench",
    name: "Alternating Dumbbell Bench Press",
    bodyPart: "Chest",
    equipment: "Dumbbell · Bench",
    format: "GIF",
    url: "https://res.cloudinary.com/dz4jlx2rr/image/upload/v1796150301/transform8/chest/alternating-dumbbell-bench-press-gif.gif",
  },
  {
    id: "db-row",
    name: "Bent-Over Dumbbell Row",
    bodyPart: "Back",
    equipment: "Dumbbell",
    format: "MP4",
    url: "https://res.cloudinary.com/dz4jlx2rr/video/upload/v1796149812/transform8/abs/abs-exercise-067-mp4.mp4",
  },
  {
    id: "leg-press",
    name: "45 Degree Leg Press",
    bodyPart: "Legs",
    equipment: "Machine",
    format: "GIF",
    url: "https://res.cloudinary.com/dz4jlx2rr/image/upload/v1796150398/transform8/legs/45-degree-leg-press-gif.gif",
  },
];

const SYSTEM_PILLARS = [
  {
    step: "01",
    icon: Layers,
    title: "Structured for Your Stage",
    desc: "Choose guided Home or Gym tracks built for beginners through advanced lifters — zero guesswork.",
  },
  {
    step: "02",
    icon: Timer,
    title: "Visual Coaching on Every Rep",
    desc: "Train with live video & GIF form demos, rest timers, tempo cues, and gear-safe alternatives.",
  },
  {
    step: "03",
    icon: TrendingUp,
    title: "Progress You Can Measure",
    desc: "Log sets online or offline, track strength milestones over 8 weeks, and join cohort rankings.",
  },
];

export function LandingPage() {
  const { loginWithGoogle, isFirebaseConfigured } = useApp();
  const [activeIdx, setActiveIdx] = useState(0);
  const activeDemo = HERO_DEMOS[activeIdx] || HERO_DEMOS[0];

  return (
    <div className="space-y-8 pb-8">
      {/* Hero Section */}
      <section className="relative overflow-hidden rounded-3xl border border-zinc-800 bg-gradient-to-br from-[#171720] via-[#101014] to-[#23120F] p-5 sm:p-8 lg:p-10">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -right-24 h-72 w-72 rounded-full bg-[#FF4D2D]/15 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 -left-24 h-64 w-64 rounded-full bg-lime-400/10 blur-3xl"
        />

        <div className="relative grid grid-cols-1 lg:grid-cols-12 gap-7 lg:gap-8 items-center">
          {/* Left: Clear Message & Two Focal Actions */}
          <div className="lg:col-span-6 space-y-5">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-lime-400/15 text-lime-300 border border-lime-400/30">
              <Sparkles className="w-3.5 h-3.5" />
              100% Free · Home &amp; Gym Ready
            </span>

            <h1 className="text-3xl sm:text-5xl font-black tracking-tight leading-[1.08] text-white">
              Train Smarter at{" "}
              <span className="text-[#FF4D2D]">Every Stage</span>.
            </h1>

            <p className="text-sm sm:text-base text-zinc-300 leading-relaxed max-w-xl">
              An adaptive workout system combining structured multi-week plans,
              HD video &amp; GIF form demos, live rest coaching, and strength
              analytics — zero paywalls or clutter.
            </p>

            {/* Focused Two-Button Action Row */}
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link
                href="/workout/A?week=1&mode=home"
                className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-2xl bg-[#FF4D2D] hover:bg-[#ff6245] text-white font-black text-sm shadow-xl shadow-[#FF4D2D]/25 transition"
              >
                <Play className="w-4 h-4 fill-current" />
                Try Day A Free
              </Link>

              <button
                type="button"
                onClick={loginWithGoogle}
                disabled={!isFirebaseConfigured}
                className="inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-2xl border border-zinc-700 bg-zinc-900/90 hover:border-zinc-500 disabled:opacity-50 text-white font-bold text-sm transition"
              >
                <LogIn className="w-4 h-4 text-[#FF4D2D]" />
                Continue with Google
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-zinc-400 pt-1">
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-lime-400" />
                Instant tryout without sign-in
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-lime-400" />
                Works offline as a mobile app
              </span>
            </div>
          </div>

          {/* Right: Live Exercise Video & GIF Showcase */}
          <div className="lg:col-span-6">
            <div className="rounded-2xl border border-zinc-800/90 bg-black/55 backdrop-blur-sm p-3 sm:p-4 space-y-3 shadow-2xl">
              <div className="flex items-center justify-between gap-2 px-1">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="px-2 py-0.5 rounded-md bg-[#FF4D2D]/20 text-[#FF4D2D] text-[10px] font-black uppercase tracking-wider shrink-0">
                    Live {activeDemo.format} Demo
                  </span>
                  <span className="text-xs font-extrabold text-white truncate">
                    {activeDemo.name}
                  </span>
                </div>
                <span className="text-[11px] text-zinc-400 shrink-0 hidden sm:inline">
                  {activeDemo.bodyPart} · {activeDemo.equipment}
                </span>
              </div>

              <div className="rounded-xl overflow-hidden bg-zinc-950/80 border border-zinc-800/80">
                <MediaPreview
                  key={activeDemo.url}
                  url={activeDemo.url}
                  alt={activeDemo.name}
                  mode="auto"
                  className="w-full h-56 sm:h-64"
                />
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {HERO_DEMOS.map((demo, idx) => {
                  const selected = idx === activeIdx;
                  return (
                    <button
                      key={demo.id}
                      type="button"
                      onClick={() => setActiveIdx(idx)}
                      className={`text-left rounded-xl border p-1.5 transition ${
                        selected
                          ? "border-[#FF4D2D] bg-[#FF4D2D]/15"
                          : "border-zinc-800 bg-zinc-900/70 hover:border-zinc-600"
                      }`}
                    >
                      <MediaPreview
                        url={demo.url}
                        alt={demo.name}
                        mode="poster-hover"
                        className="w-full h-14"
                      />
                      <div className="mt-1 px-0.5">
                        <div className="text-[10px] font-bold text-white line-clamp-1">
                          {demo.name}
                        </div>
                        <div className="flex items-center justify-between text-[9px] text-zinc-400 mt-0.5">
                          <span>{demo.bodyPart}</span>
                          <span className="font-black text-[#FF4D2D]">
                            {demo.format}
                          </span>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Clear 3-Step System Summary */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-bold uppercase tracking-wider text-zinc-400">
            How the System Works
          </h2>
          <span className="text-[11px] text-zinc-500">Simple from Day 1 to Week 8</span>
        </div>

        <div className="grid sm:grid-cols-3 gap-3.5">
          {SYSTEM_PILLARS.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.step}
                className="rounded-2xl border border-zinc-800 bg-[#131318] p-5 space-y-2.5"
              >
                <div className="flex items-center justify-between">
                  <div className="h-9 w-9 rounded-xl bg-[#FF4D2D]/15 border border-[#FF4D2D]/30 flex items-center justify-center">
                    <Icon className="w-4 h-4 text-[#FF4D2D]" />
                  </div>
                  <span className="text-xs font-black text-zinc-600">
                    {item.step}
                  </span>
                </div>
                <h3 className="font-extrabold text-sm text-white">{item.title}</h3>
                <p className="text-xs text-zinc-400 leading-relaxed">{item.desc}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Open For Everyone: Library & Rankings */}
      <section className="grid sm:grid-cols-2 gap-4">
        <Link
          href="/library"
          className="group rounded-2xl border border-zinc-800 hover:border-[#FF4D2D]/60 bg-[#131318] p-5 flex items-start justify-between gap-4 transition"
        >
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-2 text-xs font-black uppercase tracking-wider text-[#FF4D2D]">
              <Library className="w-4 h-4" />
              Open Exercise Library
            </div>
            <h3 className="font-extrabold text-base text-white">
              Browse 1,000+ Video &amp; GIF Demos
            </h3>
            <p className="text-xs text-zinc-400 leading-relaxed">
              Filter by muscle group, movement pattern, or available gear with no
              account required.
            </p>
          </div>
          <ArrowRight className="w-5 h-5 text-zinc-500 group-hover:text-[#FF4D2D] group-hover:translate-x-0.5 shrink-0 mt-1 transition" />
        </Link>

        <Link
          href="/leaderboard"
          className="group rounded-2xl border border-zinc-800 hover:border-amber-400/60 bg-[#131318] p-5 flex items-start justify-between gap-4 transition"
        >
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-2 text-xs font-black uppercase tracking-wider text-amber-400">
              <Trophy className="w-4 h-4" />
              Open Cohort Rankings
            </div>
            <h3 className="font-extrabold text-base text-white">
              Explore Stage &amp; Consistency Ranks
            </h3>
            <p className="text-xs text-zinc-400 leading-relaxed">
              See live challenge and workout streak leaderboards across Beginner,
              Intermediate, and Advanced athletes.
            </p>
          </div>
          <ArrowRight className="w-5 h-5 text-zinc-500 group-hover:text-amber-400 group-hover:translate-x-0.5 shrink-0 mt-1 transition" />
        </Link>
      </section>
    </div>
  );
}
