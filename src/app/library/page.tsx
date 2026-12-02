"use client";

import React, { useEffect, useState } from "react";
import { Search, Library as LibraryIcon, Maximize2, Layers, RotateCcw } from "lucide-react";
import { MediaPreview } from "@/components/MediaPreview";
import { ExerciseModal, ModalVariantOption } from "@/components/ExerciseModal";
import {
  MuscleBodyMap,
} from "@/components/MuscleBodyMap";
import { mapMuscleToLibraryFilter, type MuscleGroup } from "@/lib/analytics";

interface AssetItem {
  _id: string;
  name: string;
  bodyPart: string;
  format: "gif" | "mp4" | "jpg" | "png";
  url: string;
  primaryMuscle?: string;
  secondaryMuscles?: string[];
  movementPattern?: string;
  equipment?: string[];
  difficulty?: "beginner" | "intermediate" | "advanced";
  environment?: "home" | "gym" | "both";
  jointStress?: string[];
  formCues?: string[];
  clipType?: string;
  variants?: ModalVariantOption[];
}

const BODY_PARTS = [
  "All",
  "Chest",
  "Back",
  "Shoulders",
  "Arms",
  "Legs",
  "Abs",
];

const CLIP_TABS = [
  { id: "single", label: "Single Exercises" },
  { id: "circuit", label: "Circuits & Finishers" },
  { id: "mobility_flow", label: "Mobility Flows" },
];

export default function LibraryPage() {
  const [q, setQ] = useState("");
  const [bodyPart, setBodyPart] = useState("All");
  const [clipType, setClipType] = useState("single");
  const [selectedMuscle, setSelectedMuscle] = useState<MuscleGroup | null>(null);
  const [showMuscleMap, setShowMuscleMap] = useState(false);
  const [movementPattern, setMovementPattern] = useState("all");
  const [format, setFormat] = useState("all");
  const [equipment, setEquipment] = useState("all");
  const [difficulty, setDifficulty] = useState("all");
  const [page, setPage] = useState(1);
  const [assets, setAssets] = useState<AssetItem[]>([]);
  const [total, setTotal] = useState(0);
  const [ungroupedTotal, setUngroupedTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loadedKey, setLoadedKey] = useState<string | null>(null);
  const [selectedAsset, setSelectedAsset] = useState<AssetItem | null>(null);

  const requestParams = new URLSearchParams({
    page: String(page),
    limit: "24",
    grouped: "true",
    clipType,
  });
  if (q.trim()) requestParams.set("q", q.trim());
  if (bodyPart !== "All") requestParams.set("bodyPart", bodyPart);
  if (selectedMuscle) {
    requestParams.set("muscle", mapMuscleToLibraryFilter(selectedMuscle).muscleQuery);
  }
  if (movementPattern !== "all") requestParams.set("movementPattern", movementPattern);
  if (format !== "all") requestParams.set("format", format);
  if (equipment !== "all") requestParams.set("equipment", equipment);
  if (difficulty !== "all") requestParams.set("difficulty", difficulty);
  const requestKey = requestParams.toString();
  const loading = loadedKey !== requestKey;

  function handleSelectMuscle(muscle: MuscleGroup | null) {
    setSelectedMuscle(muscle);
    if (muscle) {
      setBodyPart(mapMuscleToLibraryFilter(muscle).bodyPart);
    } else {
      setBodyPart("All");
    }
    setPage(1);
  }

  function resetAllFilters() {
    setQ("");
    setBodyPart("All");
    setSelectedMuscle(null);
    setMovementPattern("all");
    setFormat("all");
    setEquipment("all");
    setDifficulty("all");
    setPage(1);
  }

  useEffect(() => {
    let active = true;
    fetch(`/api/assets?${requestKey}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!active || !d) return;
        setAssets(d.assets || []);
        setTotal(d.total || 0);
        setUngroupedTotal(d.ungroupedTotal || d.total || 0);
        setTotalPages(d.totalPages || 1);
      })
      .finally(() => {
        if (active) setLoadedKey(requestKey);
      });
    return () => {
      active = false;
    };
  }, [requestKey]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-black tracking-tight flex items-center gap-2">
            <LibraryIcon className="w-6 h-6 text-[#FF4D2D]" />
            Exercise Media Library
          </h1>
          <p className="text-xs text-zinc-400 mt-0.5">
            Canonical exercises grouped with multi-angle HD video &amp; GIF demos, cues, and equipment tags.
          </p>
        </div>
        <span className="text-xs text-zinc-400 font-semibold">
          {total} exercises{ungroupedTotal > total ? ` (${ungroupedTotal} clips)` : ""}
        </span>
      </div>

      {/* Clip Type Tabs + Muscle Map Toggle */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex flex-wrap rounded-xl border border-zinc-800 bg-[#131318] p-1 gap-1">
          {CLIP_TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                setClipType(t.id);
                setPage(1);
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                clipType === t.id
                  ? "bg-[#FF4D2D] text-white"
                  : "text-zinc-400 hover:text-zinc-200"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          {selectedMuscle && (
            <button
              type="button"
              onClick={() => handleSelectMuscle(null)}
              className="px-2.5 py-1.5 rounded-xl border border-[#FF4D2D]/50 bg-[#FF4D2D]/15 text-[#FF4D2D] text-xs font-bold"
            >
              Muscle: {selectedMuscle} ×
            </button>
          )}
          <button
            type="button"
            onClick={() => setShowMuscleMap((prev) => !prev)}
            className={`px-3 py-1.5 rounded-xl border text-xs font-bold transition ${
              showMuscleMap
                ? "bg-[#FF4D2D] border-[#FF4D2D] text-white"
                : "bg-[#131318] border-zinc-800 text-zinc-300 hover:border-zinc-600"
            }`}
          >
            {showMuscleMap ? "Hide Muscle Map" : "Muscle Map Filter"}
          </button>
        </div>
      </div>

      {showMuscleMap && (
        <div className="rounded-2xl border border-zinc-800 bg-[#131318] p-4">
          <MuscleBodyMap
            mode="filter"
            selectedMuscle={selectedMuscle}
            onSelectMuscle={handleSelectMuscle}
          />
        </div>
      )}

      {/* Filters */}
      <div className="space-y-3">
        <div className="flex flex-wrap gap-2">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-4 h-4 text-zinc-500 absolute left-3 top-3" />
            <input
              type="text"
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                setPage(1);
              }}
              placeholder="Search exercises, muscles, equipment (e.g. Squat, Push Up, Dumbbell)..."
              className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-[#131318] border border-zinc-800 text-xs text-white"
            />
          </div>
          <select
            value={movementPattern}
            onChange={(e) => {
              setMovementPattern(e.target.value);
              setPage(1);
            }}
            className="rounded-xl bg-[#131318] border border-zinc-800 px-3 py-2 text-xs font-bold"
          >
            <option value="all">All Patterns</option>
            <option value="push">Push</option>
            <option value="pull">Pull</option>
            <option value="squat">Squat</option>
            <option value="hinge">Hinge</option>
            <option value="lunge">Lunge</option>
            <option value="core">Core</option>
            <option value="carry">Carry</option>
            <option value="cardio">Cardio</option>
            <option value="isolation">Isolation</option>
            <option value="mobility">Mobility</option>
          </select>
          <select
            value={equipment}
            onChange={(e) => {
              setEquipment(e.target.value);
              setPage(1);
            }}
            className="rounded-xl bg-[#131318] border border-zinc-800 px-3 py-2 text-xs font-bold"
          >
            <option value="all">All Equipment</option>
            <option value="bodyweight">Bodyweight</option>
            <option value="dumbbell">Dumbbell</option>
            <option value="barbell">Barbell</option>
            <option value="cable">Cable</option>
            <option value="machine">Machine</option>
            <option value="kettlebell">Kettlebell</option>
            <option value="band">Resistance Band</option>
            <option value="smith-machine">Smith Machine</option>
          </select>
          <select
            value={difficulty}
            onChange={(e) => {
              setDifficulty(e.target.value);
              setPage(1);
            }}
            className="rounded-xl bg-[#131318] border border-zinc-800 px-3 py-2 text-xs font-bold"
          >
            <option value="all">All Levels</option>
            <option value="beginner">Beginner</option>
            <option value="intermediate">Intermediate</option>
            <option value="advanced">Advanced</option>
          </select>
          <select
            value={format}
            onChange={(e) => {
              setFormat(e.target.value);
              setPage(1);
            }}
            className="rounded-xl bg-[#131318] border border-zinc-800 px-3 py-2 text-xs font-bold"
          >
            <option value="all">All Formats</option>
            <option value="gif">GIF Only</option>
            <option value="mp4">Video (MP4)</option>
          </select>
        </div>

        <div className="flex gap-1.5 overflow-x-auto pb-1">
          {BODY_PARTS.map((bp) => (
            <button
              key={bp}
              onClick={() => {
                setBodyPart(bp);
                setSelectedMuscle(null);
                setPage(1);
              }}
              className={`px-3 py-1.5 rounded-full text-xs font-bold whitespace-nowrap border transition ${
                bodyPart === bp
                  ? "bg-[#FF4D2D] border-[#FF4D2D] text-white"
                  : "bg-[#131318] border-zinc-800 text-zinc-400 hover:text-white"
              }`}
            >
              {bp}
            </button>
          ))}
        </div>
      </div>

      {/* Grid */}
      {loading ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
          {Array.from({ length: 8 }).map((_, i) => (
            <div
              key={i}
              className="h-44 rounded-2xl bg-zinc-900 animate-pulse border border-zinc-800"
            />
          ))}
        </div>
      ) : assets.length === 0 ? (
        <div className="rounded-2xl border border-zinc-800 bg-[#131318] p-8 text-center space-y-3">
          <p className="text-xs text-zinc-400">
            No exercises match these filters yet.
          </p>
          <button
            type="button"
            onClick={resetAllFilters}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#FF4D2D] hover:bg-[#ff6245] text-white text-xs font-bold transition"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset All Filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
          {assets.map((a) => {
            const variantCount = a.variants?.length || 1;
            return (
              <button
                key={a._id}
                type="button"
                onClick={() => setSelectedAsset(a)}
                className="group text-left rounded-2xl border border-zinc-800 bg-[#131318] hover:border-[#FF4D2D] p-2.5 space-y-2 transition relative"
              >
                <div className="relative">
                  <MediaPreview
                    url={a.url}
                    alt={a.name}
                    mode="poster-hover"
                    className="w-full h-36"
                  />
                  {variantCount > 1 && (
                    <span className="absolute top-2 left-2 px-1.5 py-0.5 rounded-md bg-black/75 text-lime-300 text-[10px] font-bold inline-flex items-center gap-1">
                      <Layers className="w-3 h-3" />
                      {variantCount} demos
                    </span>
                  )}
                  <span className="absolute top-2 right-2 p-1.5 rounded-lg bg-black/70 text-white opacity-80 group-hover:opacity-100">
                    <Maximize2 className="w-3.5 h-3.5" />
                  </span>
                </div>
                <div>
                  <div className="text-xs font-bold line-clamp-1">{a.name}</div>
                  <div className="text-[10px] text-zinc-400 flex items-center justify-between mt-0.5">
                    <span className="truncate">
                      {a.primaryMuscle || a.bodyPart}
                      {a.equipment?.[0] ? ` · ${a.equipment[0]}` : ""}
                    </span>
                    <span className="uppercase font-bold text-[#FF4D2D] shrink-0 ml-1">
                      {a.format}
                    </span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-3 pt-2">
          <button
            disabled={page <= 1}
            onClick={() => setPage((p) => p - 1)}
            className="px-3.5 py-1.5 rounded-xl bg-zinc-900 border border-zinc-800 text-xs font-bold disabled:opacity-40"
          >
            Prev
          </button>
          <span className="text-xs text-zinc-400">
            {page} / {totalPages}
          </span>
          <button
            disabled={page >= totalPages}
            onClick={() => setPage((p) => p + 1)}
            className="px-3.5 py-1.5 rounded-xl bg-zinc-900 border border-zinc-800 text-xs font-bold disabled:opacity-40"
          >
            Next
          </button>
        </div>
      )}

      <ExerciseModal
        open={Boolean(selectedAsset)}
        onClose={() => setSelectedAsset(null)}
        name={selectedAsset?.name || ""}
        url={selectedAsset?.url}
        bodyPart={selectedAsset?.bodyPart}
        format={selectedAsset?.format}
        primaryMuscle={selectedAsset?.primaryMuscle}
        secondaryMuscles={selectedAsset?.secondaryMuscles}
        movementPattern={selectedAsset?.movementPattern}
        equipment={selectedAsset?.equipment}
        difficulty={selectedAsset?.difficulty}
        jointStress={selectedAsset?.jointStress}
        formCues={selectedAsset?.formCues}
        variants={selectedAsset?.variants}
      />
    </div>
  );
}
