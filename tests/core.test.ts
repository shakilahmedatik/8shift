import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { SYSTEM_PROGRAMS, recommendProgramKey } from "@/lib/program-catalog";
import { WARMUP_ITEMS, COOLDOWN_ITEMS } from "@/lib/program-data";
import {
  computeProAnalytics,
  CORE_MUSCLES,
  getExerciseHistorySeries,
  mapMuscleToLibraryFilter,
} from "@/lib/analytics";
import { matchesUserEquipment, rankSmartSwaps } from "@/lib/smart-swap";
import { canonicalizeExerciseSlug, inferClipType } from "@/lib/asset-taxonomy";
import { shiftMissedDaysForward } from "@/lib/schedule";
import {
  formatPlateBreakdownHint,
  isPlateLoadedExercise,
} from "@/lib/units";
import { computeSessionProgressions } from "@/lib/progression";
import {
  escapeRegex,
  isSafeHttpUrl,
  validateMeasurementPayload,
  validateProgramDays,
  validateSessionPayload,
} from "@/lib/validation";

interface EnrichedAssetFixture {
  localKey: string;
  filename: string;
  name: string;
  canonicalSlug: string;
  equipment: string[];
  aiTagged?: boolean;
  needsReview?: boolean;
  sha256: string;
}

const enrichedPath = path.resolve(process.cwd(), "scripts/enriched-assets.json");
const enriched: EnrichedAssetFixture[] = JSON.parse(
  fs.readFileSync(enrichedPath, "utf8")
);
const fileSet = new Set(enriched.map((a) => a.filename));

describe("Asset catalog & taxonomy", () => {
  it("contains 1,580 assets with all 1,074 unique clips visually tagged", () => {
    assert.equal(enriched.length, 1580);
    const uniqueHashes = new Set(enriched.map((a) => a.sha256));
    assert.equal(uniqueHashes.size, 1074);
    assert.equal(
      enriched.filter((a) => a.needsReview === true).length,
      0,
      "Expected 0 assets still marked needsReview"
    );
  });

  it("canonicalizes exercise names and classifies clip types cleanly", () => {
    assert.equal(
      canonicalizeExerciseSlug("Barbell Bench Press"),
      canonicalizeExerciseSlug("Barbell Bench Press")
    );
    assert.equal(inferClipType("Incline Push-Up, Bench Dip & Plank Tap", "cardio"), "circuit");
    assert.equal(inferClipType("Morning Hip Mobility Flow", "mobility"), "mobility_flow");
    assert.equal(inferClipType("Uncertain Clip 01", "unknown"), "exclude");
    assert.equal(inferClipType("Barbell Back Squat", "squat"), "single");
  });

  it("carries corrected equipment metadata for curls and dips", () => {
    const altCurl = enriched.find((a) => a.localKey === "Arms/Alternating Curl.gif");
    const chestDip = enriched.find((a) => a.localKey === "Back/Back Exercise 128.mp4");
    assert.deepEqual(altCurl?.equipment, ["dumbbell"]);
    assert.deepEqual(chestDip?.equipment, ["pullup-bar"]);
  });
});

describe("Program catalog & recommendations", () => {
  it("includes 9 tracks (including mobility-3) with zero missing suggested asset files", () => {
    assert.equal(SYSTEM_PROGRAMS.length, 9);
    const mobilityTrack = SYSTEM_PROGRAMS.find((p) => p.key === "mobility-3");
    assert.ok(mobilityTrack);
    assert.equal(mobilityTrack.trackCategory, "mobility");
    assert.equal(mobilityTrack.days.length, 3);

    const missing: string[] = [];
    for (const prog of SYSTEM_PROGRAMS) {
      for (const day of prog.days) {
        for (const ex of day.exercises) {
          if (ex.homeSuggestedFilename && !fileSet.has(ex.homeSuggestedFilename)) {
            missing.push(`${prog.key}/${day.dayId}/${ex.exerciseId} home=${ex.homeSuggestedFilename}`);
          }
          if (ex.gymSuggestedFilename && !fileSet.has(ex.gymSuggestedFilename)) {
            missing.push(`${prog.key}/${day.dayId}/${ex.exerciseId} gym=${ex.gymSuggestedFilename}`);
          }
        }
      }
    }
    assert.deepEqual(missing, []);
    assert.ok(WARMUP_ITEMS.every((item) => Boolean(item.mediaUrl)));
    assert.ok(COOLDOWN_ITEMS.filter((item) => Boolean(item.mediaUrl)).length >= 4);
  });

  it("recommends the right track across goals, stages, frequencies, and gear", () => {
    assert.equal(
      recommendProgramKey({
        trainingGoal: "mobility",
        experienceLevel: "beginner",
        equipmentAccess: ["bodyweight"],
        daysPerWeek: 3,
      }),
      "mobility-3"
    );
    assert.equal(
      recommendProgramKey({
        trainingGoal: "muscle",
        experienceLevel: "intermediate",
        equipmentAccess: ["barbell", "dumbbell"],
        daysPerWeek: 3,
      }),
      "fullbody-3"
    );
    assert.equal(
      recommendProgramKey({
        trainingGoal: "muscle",
        experienceLevel: "intermediate",
        equipmentAccess: ["barbell", "dumbbell"],
        daysPerWeek: 5,
      }),
      "ppl-5"
    );
    assert.equal(
      recommendProgramKey({
        trainingGoal: "strength",
        experienceLevel: "intermediate",
        equipmentAccess: ["barbell", "dumbbell"],
        daysPerWeek: 4,
      }),
      "upper-lower-4"
    );
    assert.equal(
      recommendProgramKey({
        trainingGoal: "fat_loss",
        experienceLevel: "beginner",
        equipmentAccess: ["bodyweight"],
        daysPerWeek: 4,
      }),
      "transform8-beginner"
    );
  });
});

describe("Smart swap & strict equipment matching", () => {
  it("requires all non-bodyweight gear pieces in multi-equipment moves", () => {
    assert.equal(matchesUserEquipment(["dumbbell", "bench"], ["bodyweight", "dumbbell"]), false);
    assert.equal(matchesUserEquipment(["bench", "bodyweight"], ["bodyweight", "dumbbell"]), false);
    assert.equal(matchesUserEquipment(["pullup-bar"], ["bodyweight", "dumbbell"]), false);
    assert.equal(matchesUserEquipment(["dumbbell"], ["bodyweight", "dumbbell"]), true);
    assert.equal(matchesUserEquipment(["bodyweight"], ["bodyweight", "dumbbell"]), true);
  });

  it("filters joint-stressed moves when jointSafeOnly is true", () => {
    const swaps = rankSmartSwaps(
      [
        {
          _id: "1",
          name: "Barbell Back Squat",
          bodyPart: "Legs",
          movementPattern: "squat",
          primaryMuscle: "Quads",
          equipment: ["barbell"],
          jointStress: ["knee"],
          format: "mp4",
          url: "https://example.com/1.mp4",
        },
        {
          _id: "2",
          name: "Dumbbell Glute Bridge",
          bodyPart: "Legs",
          movementPattern: "hinge",
          primaryMuscle: "Glutes",
          equipment: ["dumbbell"],
          jointStress: [],
          format: "mp4",
          url: "https://example.com/2.mp4",
        },
      ],
      {
        bodyPart: "Legs",
        equipmentAccess: ["dumbbell", "bodyweight"],
        excludedJoints: ["knee"],
        jointSafeOnly: true,
      }
    );
    assert.equal(swaps.length, 1);
    assert.equal(swaps[0].name, "Dumbbell Glute Bridge");
  });
});

describe("Pro analytics, cross-track history & schedule shift", () => {
  const nowMs = Date.UTC(2026, 11, 2, 12, 0, 0);
  const todayIso = new Date(nowMs).toISOString().slice(0, 10);
  const yesterdayIso = new Date(nowMs - 86400000).toISOString().slice(0, 10);

  it("computes 10 sub-muscles, merges canonical e1RM across tracks, and flags deload", () => {
    assert.equal(CORE_MUSCLES.length, 10);
    const heavyChestSets = Array.from({ length: 22 }, (_, i) => ({
      setNumber: i + 1,
      setType: "working" as const,
      weightKg: 80,
      reps: 8,
      rpe: 9,
      completed: true,
    }));

    const deload = computeProAnalytics({
      experienceLevel: "beginner",
      nowMs,
      habits: [
        {
          date: todayIso,
          proteinHits: true,
          carbsPortioned: true,
          waterLiters: 1.0,
          sleepHours: 5.0,
          steps: 5000,
        },
      ],
      sessions: [
        {
          programKey: "transform8",
          week: 1,
          dayId: "A",
          sessionDate: yesterdayIso,
          sessionRpe: 9,
          exercises: [
            {
              exerciseId: "T8_A1",
              exerciseName: "Barbell Bench Press",
              sets: [{ setNumber: 1, setType: "working", weightKg: 75, reps: 8, completed: true }],
            },
          ],
        },
        {
          programKey: "ppl-5",
          week: 2,
          dayId: "PUSH",
          sessionDate: todayIso,
          sessionRpe: 9.5,
          exercises: [
            {
              exerciseId: "PPL_PUSH_1",
              exerciseName: "Barbell Bench Press",
              sets: heavyChestSets,
            },
          ],
        },
      ],
    });

    assert.equal(deload.weeklyMuscleVolume.length, 10);
    const chest = deload.weeklyMuscleVolume.find((m) => m.muscle === "Chest");
    assert.ok(chest && chest.latestWeekSets === 22 && chest.zone === "high");

    const mergedBench = deload.e1rmList.find(
      (e) => e.exerciseId === canonicalizeExerciseSlug("Barbell Bench Press")
    );
    assert.ok(mergedBench);
    assert.equal(mergedBench.points.length, 2);
    assert.equal(deload.readinessAlert.level, "deload");

    const modalHist = getExerciseHistorySeries(
      [
        {
          programKey: "transform8",
          week: 1,
          dayId: "A",
          sessionDate: yesterdayIso,
          exercises: [
            {
              exerciseId: "T8_A1",
              exerciseName: "Barbell Bench Press",
              sets: [{ setNumber: 1, setType: "working", weightKg: 60, reps: 8, completed: true }],
            },
          ],
        },
        {
          programKey: "upper-lower-4",
          week: 2,
          dayId: "U1",
          sessionDate: todayIso,
          exercises: [
            {
              exerciseId: "UL_U1_1",
              exerciseName: "Barbell Bench Press",
              sets: [{ setNumber: 1, setType: "working", weightKg: 65, reps: 8, completed: true }],
            },
          ],
        },
      ],
      "Barbell Bench Press",
      6
    );
    assert.equal(modalHist.length, 2);
    assert.equal(modalHist[1].topWeightKg, 65);
  });

  it("shifts missed earlier workouts into open recovery slots cleanly", () => {
    const shifted = shiftMissedDaysForward({
      weekSlots: ["A", "B", "Walk", "C", "D", "Mobility", "Rest"],
      completedDayIds: new Set(["A"]),
      workoutDayIds: new Set(["A", "B", "C", "D"]),
      currentDayIndex: 2,
    });
    assert.equal(shifted.shiftedCount, 1);
    assert.deepEqual(shifted.nextSlots, ["A", "Walk", "B", "C", "D", "Mobility", "Rest"]);
  });

  it("formats barbell plate breakdown hints and maps all 10 body-map muscles", () => {
    assert.equal(formatPlateBreakdownHint(20, "kg"), "Bar only (20 kg)");
    assert.equal(formatPlateBreakdownHint(70, "kg"), "Per side (20 kg bar): 1×25 kg");
    assert.equal(
      formatPlateBreakdownHint(135, "lbs"),
      "Per side (45 lbs bar): 1×45 lbs"
    );
    assert.equal(isPlateLoadedExercise("Barbell Bench Press", ["barbell"]), true);
    assert.equal(isPlateLoadedExercise("Dumbbell Curl", ["dumbbell"]), false);

    assert.equal(CORE_MUSCLES.length, 10);
    for (const m of CORE_MUSCLES) {
      const mapped = mapMuscleToLibraryFilter(m);
      assert.ok(mapped.bodyPart.length > 0);
      assert.ok(mapped.muscleQuery.length > 0);
    }

    const prog = computeSessionProgressions([
      {
        programKey: "transform8",
        cycleNumber: 1,
        week: 1,
        dayId: "A",
        sessionDate: "2026-12-01",
        completed: true,
        exercises: [
          {
            exerciseId: "T8_A2",
            exerciseName: "Barbell Overhead Press",
            metricType: "weight_reps",
            sets: [{ setNumber: 1, setType: "working", weightKg: 70, reps: 10, completed: true }],
          },
        ],
      },
    ]);
    assert.equal(prog.lastByExercise["T8_A2"]?.topWeightKg, 70);
    assert.equal(prog.lastByExercise["T8_A2"]?.sets.length, 1);
  });
});

describe("Security validation, ReDoS escaping, and payload bounds", () => {
  it("escapes regex metacharacters and validates safe URLs", () => {
    assert.equal(escapeRegex("bench (1)+[a]*?"), "bench \\(1\\)\\+\\[a\\]\\*\\?");
    assert.equal(isSafeHttpUrl("https://res.cloudinary.com/demo/video.mp4"), true);
    assert.equal(isSafeHttpUrl("javascript:alert(1)"), false);
  });

  it("validates workout session payloads and flags extreme spoofed inputs", () => {
    const valid = validateSessionPayload({
      week: 2,
      cycleNumber: 1,
      dayId: "A",
      programKey: "transform8",
      mode: "gym",
      completed: true,
      exercises: [
        {
          exerciseId: "T8_A1",
          exerciseName: "Barbell Bench Press",
          sets: [{ setNumber: 1, weightKg: 80, reps: 8, completed: true }],
        },
      ],
    });
    assert.equal(valid.ok, true);

    const bogusWeight = validateSessionPayload({
      week: 1,
      dayId: "A",
      exercises: [
        {
          exerciseId: "T8_A1",
          exerciseName: "Barbell Bench Press",
          sets: [{ setNumber: 1, weightKg: 99999, reps: 10, completed: true }],
        },
      ],
    });
    assert.equal(bogusWeight.ok, false);
    if (!bogusWeight.ok) {
      assert.equal(bogusWeight.suspicious, true);
    }

    const tooManyExercises = validateSessionPayload({
      week: 1,
      dayId: "A",
      exercises: Array.from({ length: 45 }, (_, i) => ({
        exerciseId: `EX_${i}`,
        exerciseName: "Push-Up",
        sets: [],
      })),
    });
    assert.equal(tooManyExercises.ok, false);
  });

  it("validates measurement bounds and program day limits", () => {
    assert.equal(
      validateMeasurementPayload({ week: 1, weightKg: 75.5, waistCm: 80 }).ok,
      true
    );
    assert.equal(
      validateMeasurementPayload({ week: 1, weightKg: 9999 }).ok,
      false
    );
    assert.equal(validateProgramDays([{ exercises: [] }]).ok, true);
    assert.equal(
      validateProgramDays(Array.from({ length: 16 }, () => ({ exercises: [] }))).ok,
      false
    );
  });
});
