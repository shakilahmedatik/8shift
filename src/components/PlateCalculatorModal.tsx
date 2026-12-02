"use client";

import React, { useEffect, useState } from "react";
import { X, Calculator } from "lucide-react";
import {
  calculatePlatesPerSide,
  displayToKg,
  estimateOneRepMax,
  kgToDisplay,
  WeightUnit,
} from "@/lib/units";

interface PlateCalculatorModalProps {
  open: boolean;
  onClose: () => void;
  initialWeightKg: number;
  initialReps: number;
  unit: WeightUnit;
  exerciseName: string;
}

export function PlateCalculatorModal({
  open,
  onClose,
  initialWeightKg,
  initialReps,
  unit,
  exerciseName,
}: PlateCalculatorModalProps) {
  const [displayWeight, setDisplayWeight] = useState<string>(() =>
    String(kgToDisplay(initialWeightKg || 20, unit))
  );
  const [reps, setReps] = useState<number>(Math.max(1, initialReps || 8));

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  const numericWeight = Number(displayWeight) || 0;
  const weightKg = displayToKg(numericWeight, unit);
  const e1rmKg = estimateOneRepMax(weightKg, reps);
  const e1rmDisplay = kgToDisplay(e1rmKg, unit);
  const { barWeight, plates, remainder } = calculatePlatesPerSide(
    numericWeight,
    unit
  );

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-2xl border border-zinc-800 bg-[#131318] p-5 space-y-4"
      >
        <div className="flex items-center justify-between">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-[#FF4D2D] flex items-center gap-1">
              <Calculator className="w-3.5 h-3.5" />
              Barbell Plates &amp; Est. 1RM
            </div>
            <h3 className="font-black text-base mt-0.5">{exerciseName}</h3>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-zinc-800 text-zinc-400"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-[11px] text-zinc-400 font-semibold mb-1">
              Target Weight ({unit})
            </label>
            <input
              type="number"
              step={unit === "kg" ? "2.5" : "5"}
              value={displayWeight}
              onChange={(e) => setDisplayWeight(e.target.value)}
              className="w-full rounded-xl bg-zinc-950 border border-zinc-800 px-3 py-2 text-sm font-bold text-white"
            />
          </div>
          <div>
            <label className="block text-[11px] text-zinc-400 font-semibold mb-1">
              Reps Performed
            </label>
            <input
              type="number"
              min={1}
              max={30}
              value={reps}
              onChange={(e) => setReps(Math.max(1, Number(e.target.value) || 1))}
              className="w-full rounded-xl bg-zinc-950 border border-zinc-800 px-3 py-2 text-sm font-bold text-white"
            />
          </div>
        </div>

        {/* Estimated 1RM */}
        <div className="rounded-xl bg-zinc-900/80 border border-zinc-800 p-3 flex items-center justify-between">
          <div>
            <div className="text-xs font-bold text-zinc-200">
              Estimated 1RM (Epley)
            </div>
            <div className="text-[11px] text-zinc-400">
              70%: {Math.round(e1rmDisplay * 0.7)} {unit} · 85%:{" "}
              {Math.round(e1rmDisplay * 0.85)} {unit}
            </div>
          </div>
          <div className="text-xl font-black text-lime-400">
            {e1rmDisplay} {unit}
          </div>
        </div>

        {/* Plate Breakdown */}
        <div className="rounded-xl bg-zinc-900/80 border border-zinc-800 p-3 space-y-2">
          <div className="text-xs font-bold text-zinc-200">
            Plates Per Side ({barWeight} {unit} Standard Bar)
          </div>
          {numericWeight <= barWeight ? (
            <div className="text-xs text-zinc-400">
              Empty bar ({barWeight} {unit}) or below bar weight.
            </div>
          ) : plates.length === 0 ? (
            <div className="text-xs text-zinc-400">No plates needed.</div>
          ) : (
            <div className="flex flex-wrap gap-2">
              {plates.map((p) => (
                <span
                  key={p.plate}
                  className="px-2.5 py-1 rounded-lg bg-[#FF4D2D]/15 border border-[#FF4D2D]/30 text-xs font-black text-[#FF4D2D]"
                >
                  {p.count} × {p.plate} {unit}
                </span>
              ))}
            </div>
          )}
          {remainder > 0 && (
            <div className="text-[11px] text-amber-300">
              Remainder per side: {remainder} {unit}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
