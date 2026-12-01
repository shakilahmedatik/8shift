"use client";

import React, { useEffect } from "react";
import { X, Dumbbell, CheckCircle2 } from "lucide-react";
import {
  getMediaPosterUrl,
  getOptimizedMediaUrl,
  isVideoUrl,
} from "@/lib/media";

interface ExerciseModalProps {
  open: boolean;
  onClose: () => void;
  name: string;
  url?: string;
  bodyPart?: string;
  format?: string;
  subtitle?: string;
  primaryMuscle?: string;
  equipment?: string[];
  difficulty?: string;
  formCues?: string[];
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
  equipment,
  difficulty,
  formCues,
}: ExerciseModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  const isMp4 = isVideoUrl(url);
  const optimizedUrl = getOptimizedMediaUrl(url, 1080);
  const posterUrl = getMediaPosterUrl(url, 720);

  return (
    <div
      onClick={onClose}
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
            {format && (
              <span className="px-2.5 py-0.5 rounded-full bg-[#FF4D2D]/20 text-[#FF4D2D] text-[11px] font-black uppercase">
                {format}
              </span>
            )}
          </div>
          <h2 className="text-xl sm:text-2xl font-black text-white">{name}</h2>
          {subtitle && <p className="text-xs text-zinc-400 mt-0.5">{subtitle}</p>}
        </div>

        <button
          onClick={onClose}
          className="p-2.5 rounded-full bg-zinc-900 border border-zinc-700 hover:border-zinc-500 text-white transition shrink-0"
          aria-label="Close full-screen view"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Centered Media + Form Cues */}
      <div
        onClick={(e) => e.stopPropagation()}
        className="max-w-4xl w-full mx-auto flex-1 flex flex-col items-center justify-center my-4 gap-4 min-h-0"
      >
        {!optimizedUrl ? (
          <div className="flex flex-col items-center justify-center text-zinc-500">
            <Dumbbell className="w-14 h-14 mb-2 opacity-40" />
            <span className="text-sm">No media available</span>
          </div>
        ) : isMp4 ? (
          <video
            src={optimizedUrl}
            poster={posterUrl}
            autoPlay
            loop
            muted
            playsInline
            controls
            className="max-h-[65vh] max-w-full w-auto rounded-2xl border border-zinc-800 bg-black object-contain"
          />
        ) : (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={optimizedUrl}
            alt={name}
            className="max-h-[65vh] max-w-full w-auto rounded-2xl border border-zinc-800 bg-black object-contain"
          />
        )}

        {formCues && formCues.length > 0 && (
          <div className="w-full max-w-2xl rounded-2xl border border-zinc-800 bg-zinc-900/90 p-3.5 space-y-1.5">
            <div className="text-[11px] font-bold uppercase tracking-wider text-[#FF4D2D]">
              Form Cues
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
      </div>

      {/* Bottom Hint */}
      <div className="text-center text-[11px] text-zinc-500">
        Tap outside or press ESC to close
      </div>
    </div>
  );
}
