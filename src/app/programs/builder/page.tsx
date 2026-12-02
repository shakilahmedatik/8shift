"use client";

import React, { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Plus,
  Trash2,
  Save,
  Search,
  X,
  ArrowUp,
  ArrowDown,
  ShieldCheck,
  Dumbbell,
  LogIn,
} from "lucide-react";
import { useApp, ProgramDayDTO, ProgramExerciseDTO } from "@/context/AppContext";
import { MediaPreview } from "@/components/MediaPreview";
import type { MetricType } from "@/lib/offline-store";

interface AssetPickerItem {
  _id: string;
  name: string;
  bodyPart: string;
  primaryMuscle?: string;
  movementPattern?: string;
  equipment?: string[];
  difficulty?: string;
  jointStress?: string[];
  metricType?: MetricType;
  format: string;
  url: string;
}

function makeStarterDays(): ProgramDayDTO[] {
  return [
    {
      dayId: "D1",
      code: "DAY 1",
      title: "Push / Upper Focus",
      muscleFocus: "Chest / Shoulders / Triceps",
      exercises: [],
    },
    {
      dayId: "D2",
      code: "DAY 2",
      title: "Pull / Back & Arms",
      muscleFocus: "Back / Biceps / Rear Delts",
      exercises: [],
    },
    {
      dayId: "D3",
      code: "DAY 3",
      title: "Legs & Core",
      muscleFocus: "Quads / Glutes / Hamstrings / Core",
      exercises: [],
    },
  ];
}

function BuilderInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const forkKey = searchParams.get("fork");
  const editKey = searchParams.get("edit");

  const {
    firebaseUser,
    authFetch,
    trainingPrefs,
    updateTrainingPrefs,
    loginWithGoogle,
  } = useApp();

  const [name, setName] = useState("My Custom Split");
  const [description, setDescription] = useState(
    "Custom training program tailored to my goals and equipment."
  );
  const [difficulty, setDifficulty] = useState<"beginner" | "intermediate" | "advanced">(
    trainingPrefs.experienceLevel
  );
  const [weeks, setWeeks] = useState(8);
  const [days, setDays] = useState<ProgramDayDTO[]>(makeStarterDays);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Asset picker modal state
  const [pickerDayIdx, setPickerDayIdx] = useState<number | null>(null);
  const [query, setQuery] = useState("");
  const [bodyPart, setBodyPart] = useState("All");
  const [equipmentFilter, setEquipmentFilter] = useState("all");
  const [jointSafeOnly, setJointSafeOnly] = useState(true);
  const [pickerAssets, setPickerAssets] = useState<AssetPickerItem[]>([]);

  // Load fork or edit template
  useEffect(() => {
    const targetKey = editKey || forkKey;
    if (!targetKey) return;
    let active = true;

    fetch(`/api/program?key=${encodeURIComponent(targetKey)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!active || !d?.program) return;
        const p = d.program;
        setName(editKey ? p.name : `${p.name} (Custom)`);
        setDescription(p.description || "");
        setDifficulty(p.difficulty || "intermediate");
        setWeeks(p.weeks || 8);
        setDays(p.days || makeStarterDays());
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, [forkKey, editKey]);

  // Query assets for picker
  useEffect(() => {
    if (pickerDayIdx === null) return;
    let active = true;
    const p = new URLSearchParams({ limit: "30" });
    if (query.trim()) p.set("q", query.trim());
    if (bodyPart !== "All") p.set("bodyPart", bodyPart);
    if (equipmentFilter !== "all") p.set("equipment", equipmentFilter);
    if (jointSafeOnly && trainingPrefs.excludedJoints.length > 0) {
      p.set("excludeJointStress", trainingPrefs.excludedJoints.join(","));
    }

    fetch(`/api/assets?${p.toString()}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (active && d?.assets) setPickerAssets(d.assets);
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, [
    pickerDayIdx,
    query,
    bodyPart,
    equipmentFilter,
    jointSafeOnly,
    trainingPrefs.excludedJoints,
  ]);

  function addDay() {
    const nextNum = days.length + 1;
    setDays((prev) => [
      ...prev,
      {
        dayId: `D${nextNum}_${Date.now().toString(36).slice(-3)}`,
        code: `DAY ${nextNum}`,
        title: `Training Day ${nextNum}`,
        muscleFocus: "Full Body",
        exercises: [],
      },
    ]);
  }

  function removeDay(idx: number) {
    if (days.length <= 1) return;
    setDays((prev) => prev.filter((_, i) => i !== idx));
  }

  function addExerciseToDay(dayIdx: number, asset: AssetPickerItem) {
    setDays((prev) =>
      prev.map((d, idx) => {
        if (idx !== dayIdx) return d;
        const order = d.exercises.length + 1;
        const nextEx: ProgramExerciseDTO = {
          exerciseId: `C_${d.dayId}_${Date.now().toString(36)}_${order}`,
          order,
          bodyPart: asset.bodyPart,
          isFinisher: false,
          targetSets: 3,
          targetReps: asset.metricType === "seconds" ? "30 sec" : "8–12",
          restSeconds: 75,
          targetRpe: "8",
          movementPattern: asset.movementPattern,
          jointStress: asset.jointStress || [],
          homeName: asset.name,
          homeAssetId: asset._id,
          homeAssetUrl: asset.url,
          homeMetricType: asset.metricType || "weight_reps",
          gymName: asset.name,
          gymAssetId: asset._id,
          gymAssetUrl: asset.url,
          gymMetricType: asset.metricType || "weight_reps",
        };
        return { ...d, exercises: [...d.exercises, nextEx] };
      })
    );
    setPickerDayIdx(null);
  }

  function updateExercise(
    dayIdx: number,
    exIdx: number,
    patch: Partial<ProgramExerciseDTO>
  ) {
    setDays((prev) =>
      prev.map((d, di) =>
        di !== dayIdx
          ? d
          : {
              ...d,
              exercises: d.exercises.map((x, xi) =>
                xi === exIdx ? { ...x, ...patch } : x
              ),
            }
      )
    );
  }

  function moveExercise(dayIdx: number, exIdx: number, delta: -1 | 1) {
    setDays((prev) =>
      prev.map((d, di) => {
        if (di !== dayIdx) return d;
        const target = exIdx + delta;
        if (target < 0 || target >= d.exercises.length) return d;
        const copy = [...d.exercises];
        const [item] = copy.splice(exIdx, 1);
        copy.splice(target, 0, item);
        return {
          ...d,
          exercises: copy.map((ex, i) => ({ ...ex, order: i + 1 })),
        };
      })
    );
  }

  function removeExercise(dayIdx: number, exIdx: number) {
    setDays((prev) =>
      prev.map((d, di) =>
        di !== dayIdx
          ? d
          : {
              ...d,
              exercises: d.exercises
                .filter((_, xi) => xi !== exIdx)
                .map((ex, i) => ({ ...ex, order: i + 1 })),
            }
      )
    );
  }

  async function handleSave(activateAfter: boolean) {
    if (!firebaseUser) {
      await loginWithGoogle();
      return;
    }
    setErrorMsg(null);
    if (!name.trim()) {
      setErrorMsg("Program name is required.");
      return;
    }
    if (days.some((d) => d.exercises.length === 0)) {
      setErrorMsg("Each training day needs at least 1 exercise.");
      return;
    }

    setSaving(true);
    try {
      const res = editKey
        ? await authFetch(`/api/programs/${encodeURIComponent(editKey)}`, {
            method: "PATCH",
            body: JSON.stringify({
              name,
              description,
              difficulty,
              weeks,
              days,
            }),
          })
        : await authFetch("/api/programs", {
            method: "POST",
            body: JSON.stringify({
              name,
              description,
              difficulty,
              weeks,
              days,
            }),
          });

      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        setErrorMsg(d.error || "Failed to save custom program.");
        return;
      }

      const saved = await res.json();
      const savedKey = saved.program?.key || editKey;
      if (activateAfter && savedKey) {
        await updateTrainingPrefs({ activeProgramKey: savedKey });
        router.push("/");
      } else {
        router.push("/programs");
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-5 pb-16">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-black tracking-tight flex items-center gap-2">
            <Dumbbell className="w-6 h-6 text-[#FF4D2D]" />
            {editKey ? "Edit Custom Program" : "Custom Split & Program Builder"}
          </h1>
          <p className="text-xs text-zinc-400 mt-1">
            Build any 1–7 day split from the full enriched library with custom sets, reps, rest, and RPE targets.
          </p>
        </div>

        {!firebaseUser && (
          <button
            type="button"
            onClick={loginWithGoogle}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#FF4D2D] text-white text-xs font-bold"
          >
            <LogIn className="w-3.5 h-3.5" />
            Sign In to Save Custom Split
          </button>
        )}
      </div>

      {/* Program Metadata */}
      <section className="rounded-2xl border border-zinc-800 bg-[#131318] p-4 space-y-3">
        <div className="grid sm:grid-cols-4 gap-3">
          <div className="sm:col-span-2">
            <label className="text-[11px] font-semibold text-zinc-400 block mb-1">
              Program Name
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-xl bg-zinc-950 border border-zinc-800 px-3 py-2 text-xs font-bold text-white"
            />
          </div>
          <div>
            <label className="text-[11px] font-semibold text-zinc-400 block mb-1">
              Stage
            </label>
            <select
              value={difficulty}
              onChange={(e) =>
                setDifficulty(e.target.value as "beginner" | "intermediate" | "advanced")
              }
              className="w-full rounded-xl bg-zinc-950 border border-zinc-800 px-3 py-2 text-xs font-bold"
            >
              <option value="beginner">Beginner</option>
              <option value="intermediate">Intermediate</option>
              <option value="advanced">Advanced</option>
            </select>
          </div>
          <div>
            <label className="text-[11px] font-semibold text-zinc-400 block mb-1">
              Cycle Length (Weeks)
            </label>
            <input
              type="number"
              min={1}
              max={52}
              value={weeks}
              onChange={(e) => setWeeks(Math.max(1, Math.min(52, Number(e.target.value) || 8)))}
              className="w-full rounded-xl bg-zinc-950 border border-zinc-800 px-3 py-2 text-xs font-bold"
            />
          </div>
        </div>

        <div>
          <label className="text-[11px] font-semibold text-zinc-400 block mb-1">
            Description / Goal Notes
          </label>
          <input
            type="text"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="w-full rounded-xl bg-zinc-950 border border-zinc-800 px-3 py-2 text-xs text-zinc-200"
          />
        </div>
      </section>

      {/* Days */}
      <div className="space-y-4">
        {days.map((day, dayIdx) => (
          <section
            key={day.dayId}
            className="rounded-2xl border border-zinc-800 bg-[#131318] p-4 space-y-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-800 pb-3">
              <div className="grid sm:grid-cols-3 gap-2 flex-1 min-w-[240px]">
                <input
                  type="text"
                  value={day.code}
                  onChange={(e) =>
                    setDays((prev) =>
                      prev.map((d, i) => (i === dayIdx ? { ...d, code: e.target.value } : d))
                    )
                  }
                  placeholder="Code (e.g. DAY 1)"
                  className="rounded-xl bg-zinc-950 border border-zinc-800 px-3 py-1.5 text-xs font-black text-[#FF4D2D]"
                />
                <input
                  type="text"
                  value={day.title}
                  onChange={(e) =>
                    setDays((prev) =>
                      prev.map((d, i) => (i === dayIdx ? { ...d, title: e.target.value } : d))
                    )
                  }
                  placeholder="Day Title"
                  className="rounded-xl bg-zinc-950 border border-zinc-800 px-3 py-1.5 text-xs font-bold text-white"
                />
                <input
                  type="text"
                  value={day.muscleFocus}
                  onChange={(e) =>
                    setDays((prev) =>
                      prev.map((d, i) =>
                        i === dayIdx ? { ...d, muscleFocus: e.target.value } : d
                      )
                    )
                  }
                  placeholder="Muscle Focus"
                  className="rounded-xl bg-zinc-950 border border-zinc-800 px-3 py-1.5 text-xs text-zinc-300"
                />
              </div>

              {days.length > 1 && (
                <button
                  type="button"
                  onClick={() => removeDay(dayIdx)}
                  className="p-2 rounded-xl border border-zinc-800 text-zinc-400 hover:text-rose-400"
                  title="Remove day"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
            </div>

            {/* Exercises in Day */}
            <div className="space-y-2.5">
              {day.exercises.map((ex, exIdx) => (
                <div
                  key={ex.exerciseId}
                  className="rounded-xl border border-zinc-800 bg-zinc-900/70 p-3 space-y-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <MediaPreview
                        url={ex.homeAssetUrl || ex.gymAssetUrl}
                        alt={ex.homeName}
                        mode="poster-hover"
                        className="w-12 h-12 shrink-0"
                      />
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-white truncate">
                          #{exIdx + 1} · {ex.homeName}
                        </div>
                        <div className="text-[10px] text-zinc-400">
                          {ex.bodyPart}
                          {ex.movementPattern ? ` · ${ex.movementPattern}` : ""}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => moveExercise(dayIdx, exIdx, -1)}
                        className="p-1.5 rounded-lg bg-zinc-800 text-zinc-400 hover:text-white"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => moveExercise(dayIdx, exIdx, 1)}
                        className="p-1.5 rounded-lg bg-zinc-800 text-zinc-400 hover:text-white"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => removeExercise(dayIdx, exIdx)}
                        className="p-1.5 rounded-lg bg-zinc-800 text-zinc-400 hover:text-rose-400"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-[11px]">
                    <div>
                      <label className="text-zinc-500 block">Sets</label>
                      <input
                        type="number"
                        min={1}
                        max={10}
                        value={ex.targetSets || 3}
                        onChange={(e) =>
                          updateExercise(dayIdx, exIdx, {
                            targetSets: Math.max(1, Number(e.target.value) || 3),
                          })
                        }
                        className="w-full rounded-lg bg-zinc-950 border border-zinc-800 px-2 py-1 font-bold"
                      />
                    </div>
                    <div>
                      <label className="text-zinc-500 block">Reps / Target</label>
                      <input
                        type="text"
                        value={ex.targetReps || "8–12"}
                        onChange={(e) =>
                          updateExercise(dayIdx, exIdx, { targetReps: e.target.value })
                        }
                        className="w-full rounded-lg bg-zinc-950 border border-zinc-800 px-2 py-1 font-bold"
                      />
                    </div>
                    <div>
                      <label className="text-zinc-500 block">Rest (sec)</label>
                      <input
                        type="number"
                        step={15}
                        min={15}
                        value={ex.restSeconds || 75}
                        onChange={(e) =>
                          updateExercise(dayIdx, exIdx, {
                            restSeconds: Math.max(15, Number(e.target.value) || 60),
                          })
                        }
                        className="w-full rounded-lg bg-zinc-950 border border-zinc-800 px-2 py-1 font-bold"
                      />
                    </div>
                    <div>
                      <label className="text-zinc-500 block">Target RPE</label>
                      <input
                        type="text"
                        value={ex.targetRpe || "8"}
                        onChange={(e) =>
                          updateExercise(dayIdx, exIdx, { targetRpe: e.target.value })
                        }
                        className="w-full rounded-lg bg-zinc-950 border border-zinc-800 px-2 py-1 font-bold"
                      />
                    </div>
                    <div>
                      <label className="text-zinc-500 block">Metric</label>
                      <select
                        value={ex.homeMetricType || "weight_reps"}
                        onChange={(e) =>
                          updateExercise(dayIdx, exIdx, {
                            homeMetricType: e.target.value as MetricType,
                            gymMetricType: e.target.value as MetricType,
                          })
                        }
                        className="w-full rounded-lg bg-zinc-950 border border-zinc-800 px-2 py-1 font-bold"
                      >
                        <option value="weight_reps">Weight × Reps</option>
                        <option value="reps">BW Reps</option>
                        <option value="seconds">Timed (s)</option>
                        <option value="distance">Carry (m)</option>
                      </select>
                    </div>
                  </div>
                </div>
              ))}

              <button
                type="button"
                onClick={() => {
                  setQuery("");
                  setPickerDayIdx(dayIdx);
                }}
                className="w-full py-2.5 rounded-xl border border-dashed border-zinc-700 hover:border-[#FF4D2D] text-xs font-bold text-zinc-300 hover:text-white flex items-center justify-center gap-1.5 transition"
              >
                <Plus className="w-4 h-4 text-[#FF4D2D]" />
                Add Exercise to {day.code}
              </button>
            </div>
          </section>
        ))}

        <button
          type="button"
          onClick={addDay}
          className="w-full py-3 rounded-2xl border border-zinc-800 bg-[#131318] hover:border-zinc-600 text-xs font-bold flex items-center justify-center gap-1.5"
        >
          <Plus className="w-4 h-4 text-lime-400" />
          Add Training Day
        </button>
      </div>

      {errorMsg && (
        <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-xs font-bold text-rose-200">
          {errorMsg}
        </div>
      )}

      <div className="flex flex-wrap justify-end gap-2">
        <button
          type="button"
          disabled={saving}
          onClick={() => handleSave(false)}
          className="px-5 py-3 rounded-xl border border-zinc-700 bg-zinc-900 hover:border-zinc-500 text-xs font-bold"
        >
          Save to My Programs
        </button>
        <button
          type="button"
          disabled={saving}
          onClick={() => handleSave(true)}
          className="inline-flex items-center gap-1.5 px-6 py-3 rounded-xl bg-[#FF4D2D] hover:bg-[#ff6245] text-white text-xs font-black transition"
        >
          <Save className="w-4 h-4" />
          {saving ? "Saving..." : "Save & Activate Split"}
        </button>
      </div>

      {/* Exercise Picker Modal */}
      {pickerDayIdx !== null && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-2xl rounded-2xl border border-zinc-800 bg-[#131318] p-4 max-h-[85vh] flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <h3 className="font-black text-sm">
                Pick Exercise from Enriched Library
              </h3>
              <button
                type="button"
                onClick={() => setPickerDayIdx(null)}
                className="p-1 rounded-lg hover:bg-zinc-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex flex-wrap gap-2">
              <div className="relative flex-1 min-w-[180px]">
                <Search className="w-4 h-4 text-zinc-500 absolute left-3 top-2.5" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search exercise, muscle, equipment..."
                  className="w-full pl-9 pr-3 py-2 rounded-xl bg-zinc-900 border border-zinc-800 text-xs"
                />
              </div>
              <select
                value={bodyPart}
                onChange={(e) => setBodyPart(e.target.value)}
                className="rounded-xl bg-zinc-900 border border-zinc-800 px-2.5 py-2 text-xs font-bold"
              >
                {["All", "Chest", "Back", "Shoulders", "Arms", "Legs", "Abs"].map((bp) => (
                  <option key={bp} value={bp}>
                    {bp}
                  </option>
                ))}
              </select>
              <select
                value={equipmentFilter}
                onChange={(e) => setEquipmentFilter(e.target.value)}
                className="rounded-xl bg-zinc-900 border border-zinc-800 px-2.5 py-2 text-xs font-bold"
              >
                <option value="all">All Equipment</option>
                <option value="bodyweight">Bodyweight</option>
                <option value="dumbbell">Dumbbell</option>
                <option value="barbell">Barbell</option>
                <option value="cable">Cable</option>
                <option value="machine">Machine</option>
                <option value="kettlebell">Kettlebell</option>
                <option value="band">Band</option>
              </select>
            </div>

            {trainingPrefs.excludedJoints.length > 0 && (
              <label className="flex items-center gap-2 text-xs text-zinc-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={jointSafeOnly}
                  onChange={(e) => setJointSafeOnly(e.target.checked)}
                  className="accent-lime-400"
                />
                <ShieldCheck className="w-3.5 h-3.5 text-lime-400" />
                <span>
                  Hide moves stressing protected joints ({trainingPrefs.excludedJoints.join(", ")})
                </span>
              </label>
            )}

            <div className="overflow-y-auto grid grid-cols-2 sm:grid-cols-3 gap-2.5 pr-1">
              {pickerAssets.map((a) => (
                <button
                  key={a._id}
                  type="button"
                  onClick={() => addExerciseToDay(pickerDayIdx, a)}
                  className="text-left rounded-xl border border-zinc-800 bg-zinc-900/80 hover:border-[#FF4D2D] p-2 space-y-1.5 transition"
                >
                  <MediaPreview
                    url={a.url}
                    alt={a.name}
                    mode="poster-hover"
                    className="w-full h-24"
                  />
                  <div className="text-xs font-bold line-clamp-1">{a.name}</div>
                  <div className="text-[10px] text-zinc-400 truncate">
                    {a.primaryMuscle || a.bodyPart}
                    {a.equipment?.[0] ? ` · ${a.equipment[0]}` : ""}
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function ProgramBuilderPage() {
  return (
    <Suspense
      fallback={
        <div className="py-12 text-center text-zinc-400 text-sm">
          Loading builder...
        </div>
      }
    >
      <BuilderInner />
    </Suspense>
  );
}
