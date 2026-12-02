"use client";

import React, { useState } from "react";
import { Activity } from "lucide-react";
import type { MuscleGroup, MuscleVolumeBar } from "@/lib/analytics";

interface MuscleBodyMapProps {
  mode: "analytics" | "filter";
  volumes?: MuscleVolumeBar[];
  selectedMuscle?: MuscleGroup | null;
  onSelectMuscle?: (muscle: MuscleGroup | null) => void;
}

const MUSCLE_PILLS: { id: MuscleGroup; short: string }[] = [
  { id: "Chest", short: "Chest" },
  { id: "Shoulders", short: "Shoulders" },
  { id: "Biceps", short: "Biceps" },
  { id: "Triceps", short: "Triceps" },
  { id: "Lats & Back", short: "Back" },
  { id: "Abs & Core", short: "Core" },
  { id: "Quads", short: "Quads" },
  { id: "Glutes", short: "Glutes" },
  { id: "Hamstrings", short: "Hamstrings" },
  { id: "Calves", short: "Calves" },
];

export function MuscleBodyMap({
  mode,
  volumes = [],
  selectedMuscle = null,
  onSelectMuscle,
}: MuscleBodyMapProps) {
  const [hoveredMuscle, setHoveredMuscle] = useState<MuscleGroup | null>(null);
  const [localSelected, setLocalSelected] = useState<MuscleGroup>("Chest");

  const activeMuscle =
    mode === "filter" ? selectedMuscle : selectedMuscle ?? localSelected;
  const inspectedMuscle = hoveredMuscle || activeMuscle;

  const volumeByMuscle = new Map<MuscleGroup, MuscleVolumeBar>(
    volumes.map((v) => [v.muscle, v])
  );

  function handleToggle(muscle: MuscleGroup) {
    if (mode === "filter") {
      onSelectMuscle?.(selectedMuscle === muscle ? null : muscle);
      return;
    }
    setLocalSelected(muscle);
    onSelectMuscle?.(muscle);
  }

  function getRegionStyle(muscle: MuscleGroup) {
    const isFocused = activeMuscle === muscle || hoveredMuscle === muscle;
    if (mode === "filter") {
      const selected = selectedMuscle === muscle;
      return {
        fill: selected
          ? "rgba(255, 77, 45, 0.85)"
          : hoveredMuscle === muscle
          ? "rgba(255, 77, 45, 0.45)"
          : "rgba(113, 113, 122, 0.38)",
        stroke: isFocused ? "#FFFFFF" : "#3F3F46",
        strokeWidth: isFocused ? 1.8 : 1,
      };
    }

    const stat = volumeByMuscle.get(muscle);
    if (!stat || stat.latestWeekSets === 0) {
      return {
        fill: "rgba(63, 63, 70, 0.55)",
        stroke: isFocused ? "#FFFFFF" : "#52525B",
        strokeWidth: isFocused ? 1.8 : 1,
      };
    }
    if (stat.zone === "optimal") {
      return {
        fill: "rgba(163, 230, 53, 0.72)",
        stroke: isFocused ? "#FFFFFF" : "#84CC16",
        strokeWidth: isFocused ? 1.8 : 1,
      };
    }
    if (stat.zone === "high") {
      return {
        fill: "rgba(245, 158, 11, 0.78)",
        stroke: isFocused ? "#FFFFFF" : "#F59E0B",
        strokeWidth: isFocused ? 1.8 : 1,
      };
    }
    return {
      fill: "rgba(255, 77, 45, 0.68)",
      stroke: isFocused ? "#FFFFFF" : "#FF4D2D",
      strokeWidth: isFocused ? 1.8 : 1,
    };
  }

  const interactiveProps = (muscle: MuscleGroup) => ({
    role: "button" as const,
    tabIndex: 0,
    "aria-label": `${muscle} muscle group`,
    "aria-pressed": activeMuscle === muscle,
    onClick: () => handleToggle(muscle),
    onMouseEnter: () => setHoveredMuscle(muscle),
    onMouseLeave: () => setHoveredMuscle(null),
    onKeyDown: (e: React.KeyboardEvent) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        handleToggle(muscle);
      }
    },
    className: "cursor-pointer transition-all duration-150 outline-none",
    style: getRegionStyle(muscle),
  });

  const inspectedStat = inspectedMuscle
    ? volumeByMuscle.get(inspectedMuscle)
    : undefined;

  return (
    <div className="space-y-3">
      {/* Front & Back Interactive Silhouettes */}
      <div className="grid grid-cols-2 gap-3 max-w-md mx-auto">
        {/* FRONT VIEW */}
        <div className="rounded-2xl border border-zinc-800/80 bg-zinc-950/80 p-3 flex flex-col items-center">
          <span className="text-[10px] font-black uppercase tracking-widest text-zinc-500 mb-1">
            Front
          </span>
          <svg
            viewBox="0 0 180 340"
            className="w-full max-w-[165px] h-auto select-none"
            aria-label="Front anatomical muscle diagram"
          >
            <g
              fill="#1B1B24"
              stroke="#2E2E3A"
              strokeWidth="1.2"
              className="pointer-events-none"
            >
              <circle cx="90" cy="26" r="16" />
              <rect x="81" y="42" width="18" height="12" rx="4" />
              <path d="M29 124 L20 176 L31 180 L40 128 Z" />
              <path d="M151 124 L160 176 L149 180 L140 128 Z" />
              <path d="M62 254 L60 322 L76 322 L80 254 Z" />
              <path d="M100 254 L104 322 L120 322 L118 254 Z" />
            </g>

            {/* Shoulders (Front Delts) */}
            <g {...interactiveProps("Shoulders")}>
              <path d="M40 60 C35 66 33 78 39 86 L55 82 L54 62 Z" />
              <path d="M140 60 C145 66 147 78 141 86 L125 82 L126 62 Z" />
            </g>

            {/* Chest */}
            <g {...interactiveProps("Chest")}>
              <path d="M56 64 L88 68 L88 100 C74 102 60 96 55 84 Z" />
              <path d="M124 64 L92 68 L92 100 C106 102 120 96 125 84 Z" />
            </g>

            {/* Biceps */}
            <g {...interactiveProps("Biceps")}>
              <path d="M38 88 L52 86 L46 122 L31 120 Z" />
              <path d="M142 88 L128 86 L134 122 L149 120 Z" />
            </g>

            {/* Abs & Core */}
            <g {...interactiveProps("Abs & Core")}>
              <rect x="70" y="104" width="40" height="58" rx="9" />
              <path d="M57 98 L68 105 L66 156 L58 152 Z" />
              <path d="M123 98 L112 105 L114 156 L122 152 Z" />
            </g>

            {/* Quads */}
            <g {...interactiveProps("Quads")}>
              <path d="M58 168 L86 172 L83 250 L60 250 C54 222 54 192 58 168 Z" />
              <path d="M122 168 L94 172 L97 250 L120 250 C126 222 126 192 122 168 Z" />
            </g>
          </svg>
        </div>

        {/* BACK VIEW */}
        <div className="rounded-2xl border border-zinc-800/80 bg-zinc-950/80 p-3 flex flex-col items-center">
          <span className="text-[10px] font-black uppercase tracking-widest text-zinc-500 mb-1">
            Back
          </span>
          <svg
            viewBox="0 0 180 340"
            className="w-full max-w-[165px] h-auto select-none"
            aria-label="Posterior anatomical muscle diagram"
          >
            <g
              fill="#1B1B24"
              stroke="#2E2E3A"
              strokeWidth="1.2"
              className="pointer-events-none"
            >
              <circle cx="90" cy="26" r="16" />
              <rect x="81" y="42" width="18" height="12" rx="4" />
              <path d="M29 124 L20 176 L31 180 L40 128 Z" />
              <path d="M151 124 L160 176 L149 180 L140 128 Z" />
              <path d="M62 308 L64 328 L75 328 L76 308 Z" />
              <path d="M104 308 L105 328 L116 328 L118 308 Z" />
            </g>

            {/* Rear Shoulders */}
            <g {...interactiveProps("Shoulders")}>
              <path d="M40 60 C35 66 33 78 39 86 L55 80 L55 60 Z" />
              <path d="M140 60 C145 66 147 78 141 86 L125 80 L125 60 Z" />
            </g>

            {/* Lats & Back */}
            <g {...interactiveProps("Lats & Back")}>
              <path d="M57 58 L90 50 L123 58 L124 88 L112 146 L68 146 L56 88 Z" />
            </g>

            {/* Triceps */}
            <g {...interactiveProps("Triceps")}>
              <path d="M38 88 L52 85 L46 122 L31 120 Z" />
              <path d="M142 88 L128 85 L134 122 L149 120 Z" />
            </g>

            {/* Glutes */}
            <g {...interactiveProps("Glutes")}>
              <path d="M60 150 L89 152 L88 188 C74 190 61 184 57 170 Z" />
              <path d="M120 150 L91 152 L92 188 C106 190 119 184 123 170 Z" />
            </g>

            {/* Hamstrings */}
            <g {...interactiveProps("Hamstrings")}>
              <path d="M59 192 L87 192 L84 252 L60 252 Z" />
              <path d="M93 192 L121 192 L120 252 L96 252 Z" />
            </g>

            {/* Calves */}
            <g {...interactiveProps("Calves")}>
              <path d="M60 258 C56 276 58 296 63 308 L77 308 L80 258 Z" />
              <path d="M100 258 L103 308 L117 308 C122 296 124 276 120 258 Z" />
            </g>
          </svg>
        </div>
      </div>

      {/* Quick Accessible Muscle Pill Selector */}
      <div className="flex flex-wrap justify-center gap-1.5">
        {MUSCLE_PILLS.map((m) => {
          const isSelected = activeMuscle === m.id;
          const stat = volumeByMuscle.get(m.id);
          return (
            <button
              key={m.id}
              type="button"
              onClick={() => handleToggle(m.id)}
              className={`px-2.5 py-1 rounded-full text-[11px] font-bold border transition ${
                isSelected
                  ? "bg-[#FF4D2D] border-[#FF4D2D] text-white"
                  : "bg-zinc-900/90 border-zinc-800 text-zinc-300 hover:border-zinc-600"
              }`}
            >
              {m.short}
              {mode === "analytics" && stat ? ` · ${stat.latestWeekSets}` : ""}
            </button>
          );
        })}
      </div>

      {/* Mode-Specific Readout / Legend */}
      {mode === "analytics" && (
        <div className="rounded-xl border border-zinc-800 bg-zinc-900/70 p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
          {inspectedMuscle && inspectedStat ? (
            <div className="flex items-center gap-2">
              <Activity className="w-4 h-4 text-[#FF4D2D] shrink-0" />
              <div>
                <span className="font-black text-white">{inspectedMuscle}:</span>{" "}
                <span className="font-bold text-lime-300">
                  {inspectedStat.latestWeekSets} sets
                </span>{" "}
                <span className="text-zinc-400">
                  this week (avg {inspectedStat.avgWeeklySets} · target{" "}
                  {inspectedStat.mavLow}–{inspectedStat.mavHigh})
                </span>
              </div>
            </div>
          ) : (
            <span className="text-zinc-400">
              Tap any muscle group to inspect weekly sets vs target.
            </span>
          )}
          <div className="flex flex-wrap items-center gap-2.5 text-[10px] font-semibold text-zinc-400">
            <span className="inline-flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-sm bg-lime-400" />
              Optimal
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-sm bg-[#FF4D2D]" />
              Below Target
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-sm bg-amber-400" />
              High / Taper
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
