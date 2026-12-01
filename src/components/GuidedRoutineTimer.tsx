"use client";

import React, { useEffect, useState } from "react";
import { Play, Pause, SkipForward, CheckCircle2 } from "lucide-react";
import type { WarmupCoolDownItem } from "@/lib/program-data";

interface GuidedRoutineTimerProps {
  title: string;
  items: WarmupCoolDownItem[];
  doneMap: Record<string, boolean>;
  onMarkDone: (id: string, done: boolean) => void;
  onBeep: () => void;
}

export function GuidedRoutineTimer({
  title,
  items,
  doneMap,
  onMarkDone,
  onBeep,
}: GuidedRoutineTimerProps) {
  const [activeIdx, setActiveIdx] = useState<number | null>(null);
  const [paused, setPaused] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(0);

  const currentItem = activeIdx !== null ? items[activeIdx] : null;

  useEffect(() => {
    if (activeIdx === null || paused || !currentItem) return;
    const id = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          onBeep();
          onMarkDone(currentItem.id, true);
          const nextIdx = activeIdx + 1;
          if (nextIdx < items.length) {
            setActiveIdx(nextIdx);
            return items[nextIdx].seconds;
          }
          setActiveIdx(null);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(id);
  }, [activeIdx, paused, currentItem, items, onMarkDone, onBeep]);

  function startRoutine() {
    if (items.length === 0) return;
    setActiveIdx(0);
    setPaused(false);
    setSecondsLeft(items[0].seconds);
  }

  function skipCurrent() {
    if (activeIdx === null || !currentItem) return;
    onMarkDone(currentItem.id, true);
    const nextIdx = activeIdx + 1;
    if (nextIdx < items.length) {
      setActiveIdx(nextIdx);
      setSecondsLeft(items[nextIdx].seconds);
    } else {
      setActiveIdx(null);
      setSecondsLeft(0);
    }
  }

  const allDone = items.length > 0 && items.every((it) => Boolean(doneMap[it.id]));

  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-semibold text-zinc-400">
          {items.filter((i) => doneMap[i.id]).length}/{items.length} completed
        </span>
        {activeIdx === null ? (
          <button
            type="button"
            onClick={startRoutine}
            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[#FF4D2D]/15 border border-[#FF4D2D]/40 text-[#FF4D2D] text-[11px] font-bold hover:bg-[#FF4D2D]/25 transition"
          >
            {allDone ? (
              <>
                <CheckCircle2 className="w-3.5 h-3.5" />
                Replay Guided {title}
              </>
            ) : (
              <>
                <Play className="w-3 h-3 fill-current" />
                Start Guided Timer
              </>
            )}
          </button>
        ) : (
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setPaused((p) => !p)}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-zinc-800 text-xs font-bold"
            >
              {paused ? <Play className="w-3 h-3" /> : <Pause className="w-3 h-3" />}
              {paused ? "Resume" : "Pause"}
            </button>
            <button
              type="button"
              onClick={skipCurrent}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#FF4D2D] text-white text-xs font-bold"
            >
              <SkipForward className="w-3 h-3" />
              Next
            </button>
          </div>
        )}
      </div>

      {currentItem && (
        <div className="rounded-xl border border-[#FF4D2D]/50 bg-[#FF4D2D]/10 p-3 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="text-[10px] font-black uppercase tracking-wider text-[#FF4D2D]">
              Step {currentItem.order} of {items.length} · {currentItem.durationOrReps}
            </div>
            <div className="text-sm font-black text-white">{currentItem.name}</div>
            <p className="text-[11px] text-zinc-300 mt-0.5">{currentItem.cue}</p>
          </div>
          <div className="text-2xl font-black font-mono text-white shrink-0">
            {secondsLeft}s
          </div>
        </div>
      )}
    </div>
  );
}
