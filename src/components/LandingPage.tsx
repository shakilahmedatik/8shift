"use client";

import React from "react";
import Link from "next/link";
import {
  Sparkles,
  LogIn,
  Trophy,
  Library,
  Dumbbell,
  Timer,
  Calendar,
  TrendingUp,
  CheckCircle2,
  Home as HomeIcon,
  Play,
  Layers,
  BookOpen,
  Zap,
} from "lucide-react";
import { useApp } from "@/context/AppContext";
import { PHASES } from "@/lib/program-data";

export function LandingPage() {
  const { loginWithGoogle, isFirebaseConfigured } = useApp();

  const features = [
    {
      icon: Calendar,
      title: "8-Week Periodized Blueprint",
      desc: "4 structured phases (Foundation, Build, Intensify, Peak) with flexible 4-on / 3-off scheduling.",
    },
    {
      icon: HomeIcon,
      title: "Home & Gym Swaps Built-In",
      desc: "Switch any session or exercise between Home bodyweight/dumbbell and full Gym equipment.",
    },
    {
      icon: Timer,
      title: "Guided Live Gym Player",
      desc: "Auto-starting rest timers, Phase 2+ supersets, Phase 3 3-sec tempo pacer, and 2-for-2 weight alerts.",
    },
    {
      icon: TrendingUp,
      title: "Week 1 → Week 8 Retest & PRs",
      desc: "Track every set, body measurements, personal records, and prove your transformation in Week 8.",
    },
  ];

  return (
    <div className="space-y-10 pb-8">
      {/* Hero */}
      <section className="relative overflow-hidden rounded-3xl border border-zinc-800 bg-gradient-to-br from-[#181820] via-[#101014] to-[#23120F] p-6 sm:p-10">
        <div className="max-w-2xl space-y-5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-lime-400/15 text-lime-300 border border-lime-400/30">
              <Sparkles className="w-3.5 h-3.5" />
              100% Free Forever
            </span>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-[#FF4D2D]/15 text-[#FF4D2D] border border-[#FF4D2D]/30">
              Home & Gym Ready
            </span>
          </div>

          <h1 className="text-3xl sm:text-5xl font-black tracking-tight leading-tight">
            Train Smarter at{" "}
            <span className="text-[#FF4D2D]">Every Stage</span>.
          </h1>

          <p className="text-sm sm:text-base text-zinc-300 leading-relaxed">
            8Shift adapts 815+ canonical HD exercise demos, coaching form cues,
            and structured tracks (TRANSFORM8, PPL, Upper/Lower, Strength,
            Calisthenics, Conditioning, Mobility, and Custom Splits) to your level, gear,
            and joints — completely free.
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <Link
              href="/workout/A?week=1&mode=home"
              className="inline-flex items-center gap-2 px-6 py-3.5 rounded-2xl bg-[#FF4D2D] hover:bg-[#ff6245] text-white font-black text-sm shadow-xl shadow-[#FF4D2D]/25 transition"
            >
              <Play className="w-4 h-4 fill-current" />
              Try Day A Free (No Sign-In)
            </Link>

            <button
              onClick={loginWithGoogle}
              disabled={!isFirebaseConfigured}
              className="inline-flex items-center gap-2 px-5 py-3.5 rounded-2xl border border-zinc-700 bg-zinc-900/90 hover:border-zinc-500 disabled:opacity-50 text-white font-bold text-sm transition"
            >
              <LogIn className="w-4 h-4 text-[#FF4D2D]" />
              Sign In to Sync Cloud
            </button>

            <Link
              href="/generate"
              className="inline-flex items-center gap-2 px-5 py-3.5 rounded-2xl border border-lime-400/40 bg-lime-400/10 hover:bg-lime-400/20 text-lime-300 text-sm font-bold transition"
            >
              <Zap className="w-4 h-4" />
              Express Session
            </Link>

            <Link
              href="/programs"
              className="inline-flex items-center gap-2 px-5 py-3.5 rounded-2xl border border-zinc-700 bg-zinc-900/90 hover:border-zinc-500 text-sm font-bold transition"
            >
              <Layers className="w-4 h-4 text-lime-400" />
              Explore 9 Tracks
            </Link>

            <Link
              href="/leaderboard"
              className="inline-flex items-center gap-2 px-5 py-3.5 rounded-2xl border border-zinc-800 bg-zinc-950/70 hover:border-zinc-600 text-sm font-bold text-zinc-300 transition"
            >
              <Trophy className="w-4 h-4 text-amber-400" />
              Leaderboard
            </Link>

            <Link
              href="/library"
              className="inline-flex items-center gap-2 px-5 py-3.5 rounded-2xl border border-zinc-800 bg-zinc-950/70 hover:border-zinc-600 text-sm font-bold text-zinc-300 transition"
            >
              <Library className="w-4 h-4" />
              Browse Exercises
            </Link>

            <Link
              href="/blueprint"
              className="inline-flex items-center gap-2 px-5 py-3.5 rounded-2xl border border-zinc-800 bg-zinc-950/70 hover:border-zinc-600 text-sm font-bold text-zinc-300 transition"
            >
              <BookOpen className="w-4 h-4 text-[#FF4D2D]" />
              Blueprint Guide
            </Link>
          </div>
        </div>
      </section>

      {/* 4 Phases Strip */}
      <section className="space-y-3">
        <h2 className="text-sm font-bold uppercase tracking-wider text-zinc-400">
          The 4-Phase System
        </h2>
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {PHASES.map((p) => (
            <div
              key={p.id}
              className="rounded-2xl border border-zinc-800 bg-[#131318] p-4 space-y-2"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-black text-[#FF4D2D]">
                  {p.code} · Weeks {p.weeks[0]}–{p.weeks[1]}
                </span>
                <span className="text-[11px] font-bold text-zinc-400">
                  RPE {p.rpe}
                </span>
              </div>
              <div className="font-extrabold text-base">{p.name}</div>
              <div className="text-xs text-zinc-400">
                {p.sets} sets × {p.reps} reps · Rest {p.restLabel}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Features Grid */}
      <section className="grid sm:grid-cols-2 gap-4">
        {features.map((f) => {
          const Icon = f.icon;
          return (
            <div
              key={f.title}
              className="rounded-2xl border border-zinc-800 bg-[#131318] p-5 flex gap-3.5"
            >
              <div className="h-10 w-10 rounded-xl bg-[#FF4D2D]/15 border border-[#FF4D2D]/30 flex items-center justify-center shrink-0">
                <Icon className="w-5 h-5 text-[#FF4D2D]" />
              </div>
              <div>
                <h3 className="font-extrabold text-sm">{f.title}</h3>
                <p className="mt-1 text-xs text-zinc-400 leading-relaxed">
                  {f.desc}
                </p>
              </div>
            </div>
          );
        })}
      </section>

      {/* Free Promise Banner */}
      <section className="rounded-2xl border border-zinc-800 bg-[#131318] p-6 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-lime-400 font-bold text-sm">
            <CheckCircle2 className="w-4 h-4" />
            <span>Zero Paywalls. No Subscriptions.</span>
          </div>
          <p className="text-xs text-zinc-400">
            Sign in with Google and start Day A today — all 8 weeks, timers,
            analytics, and media included free.
          </p>
        </div>
        <button
          onClick={loginWithGoogle}
          disabled={!isFirebaseConfigured}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#FF4D2D] hover:bg-[#ff6245] text-white text-xs font-black transition"
        >
          <Dumbbell className="w-4 h-4" />
          Begin Day 1
        </button>
      </section>
    </div>
  );
}
