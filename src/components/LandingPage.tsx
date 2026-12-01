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
} from "lucide-react";
import { useApp } from "@/context/AppContext";
import { PHASES } from "@/lib/program-data";

export function LandingPage() {
  const { lang, loginWithGoogle, isFirebaseConfigured } = useApp();

  const features = [
    {
      icon: Calendar,
      title:
        lang === "en"
          ? "8-Week Periodized Blueprint"
          : "৮-সপ্তাহের পিরিয়ডাইজড ব্লুপ্রিন্ট",
      desc:
        lang === "en"
          ? "4 structured phases (Foundation, Build, Intensify, Peak) with flexible 4-on / 3-off scheduling."
          : "৪টি ধাপ (Foundation, Build, Intensify, Peak) এবং ফ্লেক্সিবল ৪-দিন ট্রেনিং শিডিউল।",
    },
    {
      icon: HomeIcon,
      title:
        lang === "en"
          ? "Home & Gym Swaps Built-In"
          : "ঘরে এবং জিমে করার বিকল্প",
      desc:
        lang === "en"
          ? "Switch any session or exercise between Home bodyweight/dumbbell and full Gym equipment."
          : "যেকোনো সেশন বা এক্সারসাইজ ঘরে (ডাম্বেল/বডিওয়েট) অথবা জিম ইকুইপমেন্টে বদলে নিন।",
    },
    {
      icon: Timer,
      title:
        lang === "en"
          ? "Guided Live Gym Player"
          : "লাইভ গাইডেড ওয়ার্কআউট প্লেয়ার",
      desc:
        lang === "en"
          ? "Auto-starting rest timers, Phase 2+ supersets, Phase 3 3-sec tempo pacer, and 2-for-2 weight alerts."
          : "অটো রেস্ট টাইমার, সুপারসেট ব্যাজ, ৩-সেকেন্ড টেম্পো পেসার এবং 2-for-2 ওজন বাড়ানোর অ্যালার্ট।",
    },
    {
      icon: TrendingUp,
      title:
        lang === "en"
          ? "Week 1 → Week 8 Retest & PRs"
          : "Week 1 → Week 8 রিটেস্ট ও প্রগ্রেস",
      desc:
        lang === "en"
          ? "Track every set, body measurements, personal records, and prove your transformation in Week 8."
          : "প্রতিটি সেট, বডি মেজারমেন্ট, PR এবং Week 8-এ আপনার উন্নতি প্রমাণ করুন।",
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
              {lang === "en" ? "100% Free Forever" : "সম্পূর্ণ ফ্রি"}
            </span>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-[#FF4D2D]/15 text-[#FF4D2D] border border-[#FF4D2D]/30">
              {lang === "en" ? "Home & Gym Ready" : "ঘরে ও জিমে ব্যবহারযোগ্য"}
            </span>
          </div>

          <h1 className="text-3xl sm:text-5xl font-black tracking-tight leading-tight">
            {lang === "en" ? (
              <>
                Shift Your Body in{" "}
                <span className="text-[#FF4D2D]">8 Weeks</span>.
              </>
            ) : (
              <>
                ৮ সপ্তাহে আপনার{" "}
                <span className="text-[#FF4D2D]">ট্রান্সফর্মেশন</span> শুরু করুন।
              </>
            )}
          </h1>

          <p className="text-sm sm:text-base text-zinc-300 leading-relaxed">
            {lang === "en"
              ? "8Shift turns your 8-week training blueprint and 1,500+ exercise GIF/MP4 library into a mobile-first guided workout tracker. Log sets in the gym, auto-time rests, and climb the public leaderboard — completely free."
              : "8Shift আপনার ৮-সপ্তাহের ব্লুপ্রিন্ট এবং ১,৫০০+ এক্সারসাইজ GIF/MP4 লাইব্রেরিকে একটি মোবাইল-ফার্স্ট গাইডেড ট্র্যাকারে পরিণত করে। সম্পূর্ণ ফ্রি!"}
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              onClick={loginWithGoogle}
              disabled={!isFirebaseConfigured}
              className="inline-flex items-center gap-2 px-6 py-3.5 rounded-2xl bg-[#FF4D2D] hover:bg-[#ff6245] disabled:opacity-50 text-white font-black text-sm shadow-xl shadow-[#FF4D2D]/25 transition"
            >
              <LogIn className="w-4 h-4" />
              {lang === "en"
                ? "Start Free with Google"
                : "Google দিয়ে ফ্রি শুরু করুন"}
            </button>

            <Link
              href="/leaderboard"
              className="inline-flex items-center gap-2 px-5 py-3.5 rounded-2xl border border-zinc-700 bg-zinc-900/90 hover:border-zinc-500 text-sm font-bold transition"
            >
              <Trophy className="w-4 h-4 text-amber-400" />
              {lang === "en" ? "View Leaderboard" : "লিডারবোর্ড দেখুন"}
            </Link>

            <Link
              href="/library"
              className="inline-flex items-center gap-2 px-5 py-3.5 rounded-2xl border border-zinc-800 bg-zinc-950/70 hover:border-zinc-600 text-sm font-bold text-zinc-300 transition"
            >
              <Library className="w-4 h-4" />
              {lang === "en" ? "Browse Exercises" : "এক্সারসাইজ লাইব্রেরি"}
            </Link>
          </div>
        </div>
      </section>

      {/* 4 Phases Strip */}
      <section className="space-y-3">
        <h2 className="text-sm font-bold uppercase tracking-wider text-zinc-400">
          {lang === "en" ? "The 4-Phase System" : "৪-ফেজের ট্রেনিং সিস্টেম"}
        </h2>
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {PHASES.map((p) => (
            <div
              key={p.id}
              className="rounded-2xl border border-zinc-800 bg-[#131318] p-4 space-y-2"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-black text-[#FF4D2D]">
                  {p.code} · {lang === "en" ? `Weeks ${p.weeks[0]}–${p.weeks[1]}` : `সপ্তাহ ${p.weeks[0]}–${p.weeks[1]}`}
                </span>
                <span className="text-[11px] font-bold text-zinc-400">
                  RPE {p.rpe}
                </span>
              </div>
              <div className="font-extrabold text-base">{p.name[lang]}</div>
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
            <span>
              {lang === "en"
                ? "Zero Paywalls. No Subscriptions."
                : "কোনো পেওয়াল বা সাবস্ক্রিপশন নেই।"}
            </span>
          </div>
          <p className="text-xs text-zinc-400">
            {lang === "en"
              ? "Sign in with Google and start Day A today — all 8 weeks, timers, analytics, and media included free."
              : "Google দিয়ে সাইন ইন করে আজই Day A শুরু করুন — সব ফিচার সম্পূর্ণ ফ্রি।"}
          </p>
        </div>
        <button
          onClick={loginWithGoogle}
          disabled={!isFirebaseConfigured}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#FF4D2D] hover:bg-[#ff6245] text-white text-xs font-black transition"
        >
          <Dumbbell className="w-4 h-4" />
          {lang === "en" ? "Begin Day 1" : "Day 1 শুরু করুন"}
        </button>
      </section>
    </div>
  );
}
