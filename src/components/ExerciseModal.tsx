"use client";

import React, { useEffect, useState } from "react";
import {
  X,
  Dumbbell,
  CheckCircle2,
  ShieldAlert,
  ArrowDownCircle,
  ArrowUpCircle,
  Camera,
  TrendingUp,
} from "lucide-react";
import {
  getMediaPosterUrl,
  getOptimizedMediaUrl,
  isVideoUrl,
} from "@/lib/media";
import { kgToDisplay, type WeightUnit } from "@/lib/units";
import type { ExerciseHistoryEntry } from "@/lib/analytics";

export interface ModalVariantOption {
  _id?: string;
  url: string;
  format: string;
  filename?: string;
}

export interface ModalProgressionOption {
  _id: string;
  name: string;
  url: string;
  difficulty?: string;
  equipment?: string[];
  metricType?: string;
}

interface ExerciseModalProps {
  open: boolean;
  onClose: () => void;
  name: string;
  url?: string;
  bodyPart?: string;
  format?: string;
  subtitle?: string;
  primaryMuscle?: string;
  secondaryMuscles?: string[];
  movementPattern?: string;
  equipment?: string[];
  difficulty?: string;
  jointStress?: string[];
  formCues?: string[];
  variants?: ModalVariantOption[];
  easierOptions?: ModalProgressionOption[];
  harderOptions?: ModalProgressionOption[];
  onPickProgression?: (opt: ModalProgressionOption) => void;
  history?: ExerciseHistoryEntry[];
  weightUnit?: WeightUnit;
}

export function ExerciseModal({
  open,
  onClose,
  name,
  url,
  bodyPart,
  format,
  subtitle,
  primaryMuscle,
  secondaryMuscles,
  movementPattern,
  equipment,
  difficulty,
  jointStress,
  formCues,
  variants,
  easierOptions,
  harderOptions,
  onPickProgression,
  history,
  weightUnit = "kg",
}: ExerciseModalProps) {
  const [selectedUrl, setSelectedUrl] = useState<string | undefined>(undefined);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  const variantList =
    variants && variants.length > 0
      ? variants
      : url
      ? [{ url, format: format || (isVideoUrl(url) ? "mp4" : "gif"), filename: name }]
      : [];

  const activeUrl =
    (selectedUrl && variantList.some((v) => v.url === selectedUrl)
      ? selectedUrl
      : undefined) ||
    url ||
    variantList[0]?.url;
  const activeFormat =
    variantList.find((v) => v.url === activeUrl)?.format || format;

  const isMp4 = isVideoUrl(activeUrl);
  const optimizedUrl = getOptimizedMediaUrl(activeUrl, 1080);
  const posterUrl = getMediaPosterUrl(activeUrl, 720);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={name}
      onClick={() => {
        setSelectedUrl(undefined);
        onClose();
      }}
      className="fixed inset-0 z-50 bg-black/95 backdrop-blur-md flex flex-col justify-between p-4 sm:p-6 overflow-y-auto"
    >
      {/* Top Bar */}
      <div
        onClick={(e) => e.stopPropagation()}
        className="max-w-4xl w-full mx-auto flex items-start justify-between gap-3"
      >
        <div>
          <div className="flex flex-wrap items-center gap-1.5 mb-1.5">
            {(primaryMuscle || bodyPart) && (
              <span className="px-2.5 py-0.5 rounded-full bg-zinc-800 text-zinc-200 text-[11px] font-bold">
                {primaryMuscle || bodyPart}
              </span>
            )}
            {movementPattern && movementPattern !== "unknown" && (
              <span className="px-2.5 py-0.5 rounded-full bg-sky-500/15 text-sky-300 text-[11px] font-bold capitalize">
                {movementPattern}
              </span>
            )}
            {equipment && equipment.length > 0 && (
              <span className="px-2.5 py-0.5 rounded-full bg-zinc-900 border border-zinc-700 text-zinc-300 text-[11px] font-semibold capitalize">
                {equipment.join(", ")}
              </span>
            )}
            {difficulty && (
              <span className="px-2.5 py-0.5 rounded-full bg-lime-400/15 text-lime-300 text-[11px] font-bold capitalize">
                {difficulty}
              </span>
            )}
            {activeFormat && (
              <span className="px-2.5 py-0.5 rounded-full bg-[#FF4D2D]/20 text-[#FF4D2D] text-[11px] font-black uppercase">
                {activeFormat}
              </span>
            )}
          </div>
          <h2 className="text-xl sm:text-2xl font-black text-white">{name}</h2>
          {subtitle && <p className="text-xs text-zinc-400 mt-0.5">{subtitle}</p>}
          {secondaryMuscles && secondaryMuscles.length > 0 && (
            <p className="text-[11px] text-zinc-400 mt-1">
              Secondary: <span className="text-zinc-200">{secondaryMuscles.join(", ")}</span>
            </p>
          )}
        </div>

        <button
          onClick={() => {
            setSelectedUrl(undefined);
            onClose();
          }}
          className="p-2.5 rounded-full bg-zinc-900 border border-zinc-700 hover:border-zinc-500 text-white transition shrink-0"
          aria-label="Close full-screen view"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Centered Media + Variant Switcher + Form Cues */}
      <div
        onClick={(e) => e.stopPropagation()}
        className="max-w-4xl w-full mx-auto flex-1 flex flex-col items-center justify-center my-4 gap-3.5 min-h-0"
      >
        {!optimizedUrl ? (
          <div className="flex flex-col items-center justify-center text-zinc-500 py-10">
            <Dumbbell className="w-14 h-14 mb-2 opacity-40" />
            <span className="text-sm">No media available</span>
          </div>
        ) : isMp4 ? (
          <video
            key={optimizedUrl}
            src={optimizedUrl}
            poster={posterUrl}
            autoPlay
            loop
            muted
            playsInline
            controls
            className="max-h-[55vh] max-w-full w-auto rounded-2xl border border-zinc-800 bg-black object-contain"
          />
        ) : (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            key={optimizedUrl}
            src={optimizedUrl}
            alt={name}
            className="max-h-[55vh] max-w-full w-auto rounded-2xl border border-zinc-800 bg-white object-contain"
          />
        )}

        {/* Camera Angle / Format Switcher */}
        {variantList.length > 1 && (
          <div className="flex flex-wrap items-center justify-center gap-1.5">
            <span className="text-[11px] text-zinc-400 font-semibold inline-flex items-center gap-1 mr-1">
              <Camera className="w-3.5 h-3.5" />
              Demo Angle ({variantList.length}):
            </span>
            {variantList.map((v, idx) => {
              const isSelected = v.url === activeUrl;
              return (
                <button
                  key={`${v.url}-${idx}`}
                  type="button"
                  onClick={() => setSelectedUrl(v.url)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border uppercase transition ${
                    isSelected
                      ? "bg-[#FF4D2D] border-[#FF4D2D] text-white"
                      : "bg-zinc-900 border-zinc-700 text-zinc-300 hover:border-zinc-500"
                  }`}
                >
                  #{idx + 1} · {v.format}
                </button>
              );
            })}
          </div>
        )}

        {/* Exercise Performance History & e1RM Sparkline */}
        {history && history.length > 0 && (() => {
          const e1rmPoints = history.filter((h) => h.e1rmKg > 0);
          const peakE1rmKg = e1rmPoints.length > 0 ? Math.max(...e1rmPoints.map((p) => p.e1rmKg)) : 0;
          const minE1rm = e1rmPoints.length > 1 ? Math.min(...e1rmPoints.map((p) => p.e1rmKg)) : 0;
          const maxE1rm = e1rmPoints.length > 1 ? Math.max(...e1rmPoints.map((p) => p.e1rmKg)) : 0;
          const span = Math.max(1, maxE1rm - minE1rm);
          const svgPoints =
            e1rmPoints.length >= 2
              ? e1rmPoints
                  .map((p, idx) => {
                    const x = 6 + (idx / (e1rmPoints.length - 1)) * 148;
                    const y = 30 - ((p.e1rmKg - minE1rm) / span) * 24;
                    return `${x.toFixed(1)},${y.toFixed(1)}`;
                  })
                  .join(" ")
              : "";

          return (
            <div className="w-full max-w-2xl rounded-2xl border border-zinc-800 bg-zinc-900/90 p-3.5 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-[11px] font-bold uppercase tracking-wider text-lime-400 flex items-center gap-1.5">
                  <TrendingUp className="w-3.5 h-3.5" />
                  Your Cross-Track History ({history.length} sessions)
                </div>
                {peakE1rmKg > 0 && (
                  <span className="px-2 py-0.5 rounded-md bg-lime-400/15 text-lime-300 text-[11px] font-black">
                    Peak e1RM: {kgToDisplay(peakE1rmKg, weightUnit)} {weightUnit}
                  </span>
                )}
              </div>

              {svgPoints && (
                <svg
                  viewBox="0 0 160 36"
                  className="w-full h-10 rounded-lg bg-zinc-950/90 border border-zinc-800/80 px-2"
                  aria-label="Estimated 1RM trend sparkline"
                >
                  <polyline
                    fill="none"
                    stroke="#A3E635"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    points={svgPoints}
                  />
                </svg>
              )}

              <div className="flex flex-wrap gap-1.5 text-[11px]">
                {[...history].reverse().slice(0, 5).map((h, i) => (
                  <span
                    key={`${h.date}-${i}`}
                    className="px-2 py-1 rounded-lg bg-zinc-950 border border-zinc-800 text-zinc-300"
                  >
                    <strong className="text-white">W{h.week}</strong> ({h.date.slice(5)}):{" "}
                    {h.topWeightKg > 0
                      ? `${kgToDisplay(h.topWeightKg, weightUnit)} ${weightUnit} × ${h.topReps}`
                      : h.topDurationSec > 0
                      ? `${h.topDurationSec}s`
                      : `${h.topReps} reps`}
                  </span>
                ))}
              </div>
            </div>
          );
        })()}

        {/* Form Cues & Joint Stress */}
        {(formCues && formCues.length > 0) || (jointStress && jointStress.length > 0) ? (
          <div className="w-full max-w-2xl rounded-2xl border border-zinc-800 bg-zinc-900/90 p-3.5 space-y-2">
            {formCues && formCues.length > 0 && (
              <div className="space-y-1.5">
                <div className="text-[11px] font-bold uppercase tracking-wider text-[#FF4D2D]">
                  Coaching &amp; Form Cues
                </div>
                <ul className="space-y-1 text-xs text-zinc-200">
                  {formCues.map((cue) => (
                    <li key={cue} className="flex items-start gap-2">
                      <CheckCircle2 className="w-3.5 h-3.5 text-lime-400 shrink-0 mt-0.5" />
                      <span>{cue}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {jointStress && jointStress.length > 0 && (
              <div className="pt-1.5 border-t border-zinc-800 flex flex-wrap items-center gap-1.5 text-[11px]">
                <span className="text-amber-300 font-bold inline-flex items-center gap-1">
                  <ShieldAlert className="w-3.5 h-3.5" />
                  Joint Load:
                </span>
                {jointStress.map((j) => (
                  <span
                    key={j}
                    className="px-2 py-0.5 rounded-md bg-amber-500/15 text-amber-200 capitalize"
                  >
                    {j.replace("_", " ")}
                  </span>
                ))}
              </div>
            )}
          </div>
        ) : null}

        {/* Progression Ladder (Easier / Harder) when launched from Workout Player */}
        {onPickProgression &&
          ((easierOptions && easierOptions.length > 0) ||
            (harderOptions && harderOptions.length > 0)) && (
            <div className="w-full max-w-2xl rounded-2xl border border-zinc-800 bg-zinc-900/80 p-3.5 grid sm:grid-cols-2 gap-3 text-xs">
              {easierOptions && easierOptions.length > 0 && (
                <div className="space-y-1.5">
                  <div className="text-[11px] font-bold text-lime-300 flex items-center gap-1">
                    <ArrowDownCircle className="w-3.5 h-3.5" />
                    Make Easier (Regress)
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {easierOptions.slice(0, 3).map((opt) => (
                      <button
                        key={opt._id}
                        type="button"
                        onClick={() => {
                          onPickProgression(opt);
                          setSelectedUrl(undefined);
                          onClose();
                        }}
                        className="px-2.5 py-1 rounded-lg bg-zinc-950 border border-zinc-700 hover:border-lime-400 text-left text-[11px] font-semibold text-zinc-200 transition"
                      >
                        {opt.name}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {harderOptions && harderOptions.length > 0 && (
                <div className="space-y-1.5">
                  <div className="text-[11px] font-bold text-[#FF4D2D] flex items-center gap-1">
                    <ArrowUpCircle className="w-3.5 h-3.5" />
                    Make Harder (Progress)
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {harderOptions.slice(0, 3).map((opt) => (
                      <button
                        key={opt._id}
                        type="button"
                        onClick={() => {
                          onPickProgression(opt);
                          setSelectedUrl(undefined);
                          onClose();
                        }}
                        className="px-2.5 py-1 rounded-lg bg-zinc-950 border border-zinc-700 hover:border-[#FF4D2D] text-left text-[11px] font-semibold text-zinc-200 transition"
                      >
                        {opt.name}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
      </div>

      {/* Bottom Hint */}
      <div className="text-center text-[11px] text-zinc-500">
        Tap outside or press ESC to close
      </div>
    </div>
  );
}
