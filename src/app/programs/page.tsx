"use client";

import React, { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Layers,
  Sparkles,
  CheckCircle2,
  Plus,
  Copy,
  Edit3,
  Trash2,
  Play,
  Sliders,
  Zap,
} from "lucide-react";
import { useApp, ProgramTemplateDTO } from "@/context/AppContext";
import { recommendProgramKey } from "@/lib/program-catalog";

const CATEGORIES = [
  { id: "all", label: "All Tracks" },
  { id: "transformation", label: "Transformation" },
  { id: "hypertrophy", label: "Hypertrophy" },
  { id: "strength", label: "Strength" },
  { id: "calisthenics", label: "Calisthenics" },
  { id: "conditioning", label: "Conditioning" },
  { id: "mobility", label: "Mobility" },
  { id: "custom", label: "My Custom" },
];

export default function ProgramsCatalogPage() {
  const router = useRouter();
  const {
    firebaseUser,
    authFetch,
    trainingPrefs,
    updateTrainingPrefs,
    loginWithGoogle,
  } = useApp();

  const [programs, setPrograms] = useState<ProgramTemplateDTO[]>([]);
  const [loadedScope, setLoadedScope] = useState<string | null>(null);
  const [category, setCategory] = useState("all");
  const [difficulty, setDifficulty] = useState("all");
  const [activatingKey, setActivatingKey] = useState<string | null>(null);
  const [cloningKey, setCloningKey] = useState<string | null>(null);

  const scopeKey = firebaseUser?.uid || "guest";
  const loading = loadedScope !== scopeKey;

  const loadPrograms = useCallback(async () => {
    try {
      const res = firebaseUser
        ? await authFetch("/api/programs")
        : await fetch("/api/programs");
      if (res.ok) {
        const d = await res.json();
        setPrograms(d.programs || []);
      }
    } finally {
      setLoadedScope(scopeKey);
    }
  }, [firebaseUser, authFetch, scopeKey]);

  useEffect(() => {
    let active = true;
    const req = firebaseUser
      ? authFetch("/api/programs")
      : fetch("/api/programs");
    req
      .then((res) => (res.ok ? res.json() : null))
      .then((d) => {
        if (active && d?.programs) setPrograms(d.programs);
      })
      .finally(() => {
        if (active) setLoadedScope(scopeKey);
      });
    return () => {
      active = false;
    };
  }, [firebaseUser, authFetch, scopeKey]);

  const recommendedKey = recommendProgramKey(trainingPrefs);

  async function handleActivate(key: string) {
    setActivatingKey(key);
    try {
      await updateTrainingPrefs({ activeProgramKey: key });
      router.push("/");
    } finally {
      setActivatingKey(null);
    }
  }

  async function handleQuickClone(prog: ProgramTemplateDTO) {
    if (!firebaseUser) {
      await loginWithGoogle();
      return;
    }
    setCloningKey(prog.key);
    try {
      const res = await authFetch("/api/programs", {
        method: "POST",
        body: JSON.stringify({
          name: `${prog.name} (Clone)`,
          description: prog.description,
          difficulty: prog.difficulty,
          weeks: prog.weeks,
          forkFromKey: prog.key,
          trackCategory: "custom",
        }),
      });
      if (res.ok) {
        await loadPrograms();
        setCategory("custom");
      }
    } finally {
      setCloningKey(null);
    }
  }

  async function handleDeleteCustom(key: string) {
    if (!window.confirm("Delete this custom program?")) return;
    const res = await authFetch(`/api/programs/${encodeURIComponent(key)}`, {
      method: "DELETE",
    });
    if (res.ok) {
      if (trainingPrefs.activeProgramKey === key) {
        await updateTrainingPrefs({ activeProgramKey: "transform8" });
      }
      await loadPrograms();
    }
  }

  const filtered = programs.filter((p) => {
    if (category === "custom" && p.isSystem) return false;
    if (category !== "all" && category !== "custom" && p.trackCategory !== category) {
      return false;
    }
    if (difficulty !== "all" && p.difficulty !== difficulty) return false;
    return true;
  });

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-black tracking-tight flex items-center gap-2">
            <Layers className="w-6 h-6 text-[#FF4D2D]" />
            Training Programs &amp; Splits
          </h1>
          <p className="text-xs text-zinc-400 mt-1">
            Choose a curated program matched to your stage &amp; equipment, fork any split, or build your own from scratch.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/generate"
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#FF4D2D]/40 bg-[#FF4D2D]/15 hover:bg-[#FF4D2D]/25 text-xs font-bold text-[#FF4D2D]"
          >
            <Zap className="w-3.5 h-3.5" />
            Express Workout
          </Link>
          <Link
            href="/setup"
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-zinc-700 bg-zinc-900 hover:border-zinc-500 text-xs font-bold"
          >
            <Sliders className="w-3.5 h-3.5 text-lime-400" />
            Athlete Setup
          </Link>
          <Link
            href="/programs/builder"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#FF4D2D] hover:bg-[#ff6245] text-white text-xs font-black transition"
          >
            <Plus className="w-4 h-4" />
            Build Custom Split
          </Link>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-1.5 overflow-x-auto pb-1">
          {CATEGORIES.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setCategory(c.id)}
              className={`px-3 py-1.5 rounded-full text-xs font-bold whitespace-nowrap border transition ${
                category === c.id
                  ? "bg-[#FF4D2D] border-[#FF4D2D] text-white"
                  : "bg-[#131318] border-zinc-800 text-zinc-400 hover:text-white"
              }`}
            >
              {c.label}
            </button>
          ))}
        </div>

        <select
          value={difficulty}
          onChange={(e) => setDifficulty(e.target.value)}
          className="rounded-xl bg-[#131318] border border-zinc-800 px-3 py-1.5 text-xs font-bold"
        >
          <option value="all">All Stages</option>
          <option value="beginner">Beginner</option>
          <option value="intermediate">Intermediate</option>
          <option value="advanced">Advanced</option>
        </select>
      </div>

      {/* Program Cards */}
      {loading ? (
        <div className="grid md:grid-cols-2 gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div
              key={i}
              className="h-52 rounded-2xl bg-zinc-900 animate-pulse border border-zinc-800"
            />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-2xl border border-zinc-800 bg-[#131318] p-8 text-center space-y-3">
          <p className="text-xs text-zinc-400">
            No programs match this filter yet.
          </p>
          <Link
            href="/programs/builder"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#FF4D2D] text-white text-xs font-bold"
          >
            <Plus className="w-3.5 h-3.5" />
            Create Custom Program
          </Link>
        </div>
      ) : (
        <div className="grid md:grid-cols-2 gap-4">
          {filtered.map((prog) => {
            const isActive = trainingPrefs.activeProgramKey === prog.key;
            const isRecommended = prog.key === recommendedKey;

            return (
              <div
                key={prog.key}
                className={`rounded-2xl border p-5 flex flex-col justify-between gap-4 bg-[#131318] ${
                  isActive
                    ? "border-lime-400/60"
                    : isRecommended
                    ? "border-[#FF4D2D]/50"
                    : "border-zinc-800"
                }`}
              >
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="px-2 py-0.5 rounded-md bg-zinc-800 text-[10px] font-black uppercase text-zinc-200">
                        {prog.trackCategory}
                      </span>
                      <span className="px-2 py-0.5 rounded-md bg-zinc-900 border border-zinc-700 text-[10px] font-bold capitalize text-zinc-300">
                        {prog.difficulty}
                      </span>
                      {!prog.isSystem && (
                        <span className="px-2 py-0.5 rounded-md bg-purple-500/20 text-purple-300 text-[10px] font-black">
                          CUSTOM
                        </span>
                      )}
                      {isRecommended && (
                        <span className="px-2 py-0.5 rounded-md bg-[#FF4D2D]/20 text-[#FF4D2D] text-[10px] font-black inline-flex items-center gap-1">
                          <Sparkles className="w-3 h-3" />
                          MATCHED TO YOU
                        </span>
                      )}
                    </div>
                    {isActive && (
                      <span className="inline-flex items-center gap-1 text-[11px] font-black text-lime-400">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        ACTIVE
                      </span>
                    )}
                  </div>

                  <div>
                    <h2 className="text-lg font-black">{prog.name}</h2>
                    <p className="text-xs text-zinc-400 mt-1 leading-relaxed">
                      {prog.description}
                    </p>
                  </div>

                  <div className="text-[11px] text-zinc-300 font-semibold">
                    {prog.daysPerWeek} days/week · {prog.weeks} weeks ·{" "}
                    {prog.days.reduce((sum, d) => sum + d.exercises.length, 0)} exercises
                  </div>

                  <div className="flex flex-wrap gap-1.5 pt-0.5">
                    {prog.days.map((d) => (
                      <span
                        key={d.dayId}
                        className="px-2 py-1 rounded-lg bg-zinc-900 border border-zinc-800 text-[11px] text-zinc-300"
                      >
                        <strong className="text-white">{d.code}</strong> · {d.title}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-zinc-800/80">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      disabled={cloningKey === prog.key}
                      onClick={() => handleQuickClone(prog)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-zinc-700 bg-zinc-900 hover:border-lime-400/50 text-xs font-bold disabled:opacity-50"
                      title="One-click clone to My Custom splits"
                    >
                      <Copy className="w-3 h-3 text-lime-400" />
                      {cloningKey === prog.key ? "Cloning..." : "1-Click Clone"}
                    </button>

                    <Link
                      href={`/programs/builder?fork=${encodeURIComponent(prog.key)}`}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-zinc-700 bg-zinc-900 hover:border-zinc-500 text-xs font-bold"
                    >
                      Fork &amp; Customize
                    </Link>

                    {!prog.isSystem && firebaseUser && (
                      <>
                        <Link
                          href={`/programs/builder?edit=${encodeURIComponent(prog.key)}`}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-zinc-700 bg-zinc-900 hover:border-zinc-500 text-xs font-bold"
                        >
                          <Edit3 className="w-3 h-3" />
                          Edit
                        </Link>
                        <button
                          type="button"
                          onClick={() => handleDeleteCustom(prog.key)}
                          className="p-1.5 rounded-xl border border-zinc-800 bg-zinc-900 text-zinc-400 hover:text-rose-400"
                          title="Delete custom program"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </>
                    )}
                  </div>

                  <button
                    type="button"
                    disabled={activatingKey === prog.key}
                    onClick={() => handleActivate(prog.key)}
                    className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-black transition ${
                      isActive
                        ? "bg-lime-400 text-zinc-950"
                        : "bg-[#FF4D2D] hover:bg-[#ff6245] text-white"
                    }`}
                  >
                    <Play className="w-3.5 h-3.5 fill-current" />
                    {activatingKey === prog.key
                      ? "Activating..."
                      : isActive
                      ? "Open Dashboard"
                      : "Activate Track"}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
