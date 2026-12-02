"use client";

import writeXlsxFile, { type Row, type SheetData } from "write-excel-file/browser";
import readXlsxFile, { type CellValue } from "read-excel-file/browser";
import { estimateOneRepMax } from "@/lib/units";
import { PHASES, getPhaseForWeek } from "@/lib/program-data";
import type { MetricType, SetType } from "@/lib/offline-store";

type RawCell = CellValue | null | undefined;

export interface ExportProgramLike {
  name: string;
  days: {
    code: string;
    title: string;
    exercises: {
      homeName: string;
      gymName: string;
      bodyPart: string;
    }[];
  }[];
}

export interface ExportSessionLike {
  programKey?: string;
  cycleNumber?: number;
  week: number;
  dayId: string;
  mode?: "home" | "gym";
  sessionDate: string;
  durationMinutes?: number;
  sessionRpe?: number;
  notes?: string;
  completed?: boolean;
  exercises?: {
    exerciseId: string;
    exerciseName: string;
    mode?: "home" | "gym";
    metricType?: MetricType | string;
    sets?: {
      setNumber: number;
      setType?: SetType | string;
      weightKg: number;
      reps: number;
      durationSec?: number;
      distanceM?: number;
      rpe?: number;
      completed?: boolean;
    }[];
    notes?: string;
  }[];
}

export interface ExportMeasurementLike {
  date: string;
  week: number;
  weightKg?: number;
  waistCm?: number;
  chestCm?: number;
  armsCm?: number;
  thighsCm?: number;
  bodyFatPct?: number;
  notes?: string;
}

export interface ExportPrLike {
  exerciseId: string;
  exerciseName: string;
  maxWeightKg: number;
  maxReps: number;
  maxDurationSec?: number;
  date: string;
}

export interface ExportBenchmarkLike {
  pushups60s?: number;
  squats60s?: number;
  plankMaxSec?: number;
  row8rmKg?: number;
}

export interface ParsedImportSession {
  programKey: string;
  cycleNumber: number;
  week: number;
  dayId: string;
  mode: "home" | "gym";
  sessionDate: string;
  completed: boolean;
  sessionRpe?: number;
  notes: string;
  exercises: {
    exerciseId: string;
    exerciseName: string;
    mode: "home" | "gym";
    metricType: MetricType;
    sets: {
      setNumber: number;
      setType: SetType;
      metricType: MetricType;
      weightKg: number;
      reps: number;
      durationSec?: number;
      distanceM?: number;
      rpe?: number;
      completed: boolean;
    }[];
    notes?: string;
  }[];
}

export interface ParsedImportMeasurement {
  date: string;
  week: number;
  weightKg?: number;
  waistCm?: number;
  chestCm?: number;
  armsCm?: number;
  thighsCm?: number;
  bodyFatPct?: number;
  notes?: string;
}

export interface ParsedSpreadsheetResult {
  fileName: string;
  sessions: ParsedImportSession[];
  measurements: ParsedImportMeasurement[];
  totalWorkoutRows: number;
  skippedExampleRows: number;
  warnings: string[];
}

function headerCell(value: string) {
  return {
    value,
    fontWeight: "bold" as const,
    backgroundColor: "#18181B",
    textColor: "#FFFFFF",
    align: "left" as const,
  };
}

function sectionCell(value: string) {
  return {
    value,
    fontWeight: "bold" as const,
    backgroundColor: "#FF4D2D",
    textColor: "#FFFFFF",
  };
}

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export async function exportProgressWorkbookXlsx(params: {
  athleteName: string;
  program?: ExportProgramLike | null;
  sessions: ExportSessionLike[];
  measurements: ExportMeasurementLike[];
  prs: ExportPrLike[];
  week1?: ExportBenchmarkLike;
  week8?: ExportBenchmarkLike;
}): Promise<void> {
  const { athleteName, program, sessions, measurements, prs, week1, week8 } = params;
  const completedSessions = sessions.filter((s) => s.completed !== false);

  const sortedMeas = [...measurements].sort((a, b) => a.date.localeCompare(b.date));
  const startWeight = sortedMeas.find((m) => typeof m.weightKg === "number")?.weightKg;
  const endWeight = [...sortedMeas]
    .reverse()
    .find((m) => typeof m.weightKg === "number")?.weightKg;

  // 1. Dashboard Sheet
  const dashboardRows: SheetData = [
    [sectionCell("8SHIFT · PROGRESS TRACKER"), null, null, null],
    [{ value: "Athlete" }, { value: athleteName || "Athlete", fontWeight: "bold" }, { value: "Program" }, { value: program?.name || "TRANSFORM8 Classic", fontWeight: "bold" }],
    [{ value: "Exported Date" }, { value: new Date().toISOString().slice(0, 10) }, { value: "Workouts Completed" }, { value: completedSessions.length }],
    [{ value: "Starting Weight (kg)" }, { value: startWeight ?? "-" }, { value: "Latest Weight (kg)" }, { value: endWeight ?? "-" }],
    [],
    [headerCell("Retest Benchmark"), headerCell("Week 1 Baseline"), headerCell("Week 8 Retest"), headerCell("Change")],
    [
      { value: "Max Push-Ups (60s)" },
      { value: week1?.pushups60s ?? "" },
      { value: week8?.pushups60s ?? "" },
      {
        value:
          typeof week1?.pushups60s === "number" && typeof week8?.pushups60s === "number"
            ? week8.pushups60s - week1.pushups60s
            : "",
      },
    ],
    [
      { value: "Bodyweight Squats (60s)" },
      { value: week1?.squats60s ?? "" },
      { value: week8?.squats60s ?? "" },
      {
        value:
          typeof week1?.squats60s === "number" && typeof week8?.squats60s === "number"
            ? week8.squats60s - week1.squats60s
            : "",
      },
    ],
    [
      { value: "Plank Hold (seconds)" },
      { value: week1?.plankMaxSec ?? "" },
      { value: week8?.plankMaxSec ?? "" },
      {
        value:
          typeof week1?.plankMaxSec === "number" && typeof week8?.plankMaxSec === "number"
            ? week8.plankMaxSec - week1.plankMaxSec
            : "",
      },
    ],
    [
      { value: "Row / Pull 8RM (kg)" },
      { value: week1?.row8rmKg ?? "" },
      { value: week8?.row8rmKg ?? "" },
      {
        value:
          typeof week1?.row8rmKg === "number" && typeof week8?.row8rmKg === "number"
            ? Math.round((week8.row8rmKg - week1.row8rmKg) * 10) / 10
            : "",
      },
    ],
  ];

  // 2. Workout Log Sheet (1 row per logged set, compatible with re-import)
  const workoutRows: SheetData = [
    [
      headerCell("Date"),
      headerCell("Week"),
      headerCell("Day"),
      headerCell("Exercise"),
      headerCell("Program"),
      headerCell("Mode"),
      headerCell("Set #"),
      headerCell("Set Type"),
      headerCell("Weight (kg)"),
      headerCell("Reps Done"),
      headerCell("Duration (s)"),
      headerCell("RPE"),
      headerCell("Completed"),
      headerCell("Notes"),
    ],
  ];

  for (const s of [...sessions].sort((a, b) => a.sessionDate.localeCompare(b.sessionDate))) {
    for (const ex of s.exercises || []) {
      const sets = ex.sets || [];
      if (sets.length === 0) {
        workoutRows.push([
          { value: s.sessionDate },
          { value: s.week },
          { value: s.dayId },
          { value: ex.exerciseName },
          { value: s.programKey || "transform8" },
          { value: ex.mode || s.mode || "home" },
          { value: 1 },
          { value: "working" },
          { value: 0 },
          { value: 0 },
          { value: 0 },
          { value: s.sessionRpe ?? "" },
          { value: s.completed ? "Y" : "N" },
          { value: ex.notes || s.notes || "" },
        ]);
      } else {
        for (const st of sets) {
          workoutRows.push([
            { value: s.sessionDate },
            { value: s.week },
            { value: s.dayId },
            { value: ex.exerciseName },
            { value: s.programKey || "transform8" },
            { value: ex.mode || s.mode || "home" },
            { value: st.setNumber },
            { value: st.setType || "working" },
            { value: Number(st.weightKg) || 0 },
            { value: Number(st.reps) || 0 },
            { value: Number(st.durationSec) || 0 },
            { value: st.rpe ?? s.sessionRpe ?? "" },
            { value: st.completed ? "Y" : "N" },
            { value: ex.notes || s.notes || "" },
          ]);
        }
      }
    }
  }

  // 3. Body Measurements Sheet
  const measRows: SheetData = [
    [
      headerCell("Date"),
      headerCell("Week"),
      headerCell("Weight (kg)"),
      headerCell("Waist (cm)"),
      headerCell("Chest (cm)"),
      headerCell("Arms (cm)"),
      headerCell("Thighs (cm)"),
      headerCell("Body Fat %"),
      headerCell("Notes"),
    ],
    ...sortedMeas.map((m): Row => [
      { value: m.date },
      { value: m.week },
      { value: m.weightKg ?? "" },
      { value: m.waistCm ?? "" },
      { value: m.chestCm ?? "" },
      { value: m.armsCm ?? "" },
      { value: m.thighsCm ?? "" },
      { value: m.bodyFatPct ?? "" },
      { value: m.notes || "" },
    ]),
  ];

  // 4. Personal Records Sheet
  const prRows: SheetData = [
    [
      headerCell("Exercise"),
      headerCell("Best Weight Logged (kg)"),
      headerCell("Reps @ Best"),
      headerCell("Est 1RM (kg)"),
      headerCell("Best Hold (s)"),
      headerCell("Date Achieved"),
    ],
    ...prs.map((pr): Row => [
      { value: pr.exerciseName },
      { value: pr.maxWeightKg },
      { value: pr.maxReps },
      {
        value:
          pr.maxWeightKg > 0 && pr.maxReps > 0
            ? estimateOneRepMax(pr.maxWeightKg, pr.maxReps)
            : 0,
      },
      { value: pr.maxDurationSec || 0 },
      { value: pr.date },
    ]),
  ];

  // 5. Program Reference Sheet
  const refRows: SheetData = [
    [
      headerCell("Day"),
      headerCell("Home Exercise"),
      headerCell("Gym Exercise"),
      headerCell("Body Part"),
      headerCell("Phase"),
      headerCell("Sets x Reps / RPE"),
    ],
  ];
  const refDays = program?.days || [];
  let rowIdx = 0;
  for (const d of refDays) {
    for (const ex of d.exercises || []) {
      const ph = PHASES[rowIdx % PHASES.length];
      refRows.push([
        { value: `${d.code} — ${d.title}` },
        { value: ex.homeName },
        { value: ex.gymName },
        { value: ex.bodyPart },
        { value: rowIdx < PHASES.length ? `${ph.code} (${ph.name} W${ph.weeks[0]}-${ph.weeks[1]})` : "" },
        { value: rowIdx < PHASES.length ? `${ph.sets} x ${ph.reps} @ RPE ${ph.rpe}` : "" },
      ]);
      rowIdx += 1;
    }
  }

  const fileSlug = new Date().toISOString().slice(0, 10);
  await writeXlsxFile(
    [
      {
        sheet: "Dashboard",
        data: dashboardRows,
        columns: [{ width: 26 }, { width: 20 }, { width: 22 }, { width: 28 }],
      },
      {
        sheet: "Workout Log",
        data: workoutRows,
        stickyRowsCount: 1,
        columns: [
          { width: 12 },
          { width: 7 },
          { width: 7 },
          { width: 28 },
          { width: 18 },
          { width: 8 },
          { width: 7 },
          { width: 10 },
          { width: 12 },
          { width: 10 },
          { width: 12 },
          { width: 7 },
          { width: 10 },
          { width: 26 },
        ],
      },
      {
        sheet: "Body Measurements",
        data: measRows,
        stickyRowsCount: 1,
        columns: [
          { width: 12 },
          { width: 7 },
          { width: 12 },
          { width: 12 },
          { width: 12 },
          { width: 12 },
          { width: 12 },
          { width: 12 },
          { width: 26 },
        ],
      },
      {
        sheet: "Personal Records",
        data: prRows,
        stickyRowsCount: 1,
        columns: [
          { width: 30 },
          { width: 22 },
          { width: 14 },
          { width: 14 },
          { width: 14 },
          { width: 14 },
        ],
      },
      {
        sheet: "Program Reference",
        data: refRows,
        stickyRowsCount: 1,
        columns: [
          { width: 26 },
          { width: 26 },
          { width: 26 },
          { width: 14 },
          { width: 20 },
          { width: 24 },
        ],
      },
    ]
  ).toFile(`8Shift-Progress-Tracker-${fileSlug}.xlsx`);
}

function escapeCsvCell(val: unknown): string {
  const s = val === null || val === undefined ? "" : String(val);
  if (/[",\n\r]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export function exportWorkoutLogsCsv(sessions: ExportSessionLike[]): void {
  const header = [
    "Date",
    "Program",
    "Cycle",
    "Week",
    "Day",
    "Mode",
    "Exercise",
    "Set",
    "SetType",
    "WeightKg",
    "Reps",
    "DurationSec",
    "RPE",
    "Completed",
    "Notes",
  ];
  const lines = [header.join(",")];

  for (const s of [...sessions].sort((a, b) => a.sessionDate.localeCompare(b.sessionDate))) {
    for (const ex of s.exercises || []) {
      for (const st of ex.sets || []) {
        lines.push(
          [
            s.sessionDate,
            s.programKey || "transform8",
            s.cycleNumber || 1,
            s.week,
            s.dayId,
            ex.mode || s.mode || "home",
            ex.exerciseName,
            st.setNumber,
            st.setType || "working",
            st.weightKg,
            st.reps,
            st.durationSec ?? "",
            st.rpe ?? s.sessionRpe ?? "",
            st.completed ? "Y" : "N",
            ex.notes || s.notes || "",
          ]
            .map(escapeCsvCell)
            .join(",")
        );
      }
    }
  }

  const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
  downloadBlob(blob, `8Shift-Workouts-${new Date().toISOString().slice(0, 10)}.csv`);
}

export function exportMeasurementsCsv(measurements: ExportMeasurementLike[]): void {
  const header = [
    "Date",
    "Week",
    "WeightKg",
    "WaistCm",
    "ChestCm",
    "ArmsCm",
    "ThighsCm",
    "BodyFatPct",
    "Notes",
  ];
  const lines = [header.join(",")];
  for (const m of measurements) {
    lines.push(
      [
        m.date,
        m.week,
        m.weightKg ?? "",
        m.waistCm ?? "",
        m.chestCm ?? "",
        m.armsCm ?? "",
        m.thighsCm ?? "",
        m.bodyFatPct ?? "",
        m.notes || "",
      ]
        .map(escapeCsvCell)
        .join(",")
    );
  }
  const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
  downloadBlob(blob, `8Shift-Measurements-${new Date().toISOString().slice(0, 10)}.csv`);
}

function normalizeDateCell(val: RawCell): string {
  if (val instanceof Date && !Number.isNaN(val.getTime())) {
    return val.toISOString().slice(0, 10);
  }
  if (typeof val === "number" && val > 20000 && val < 90000) {
    // Excel serial date (epoch 1899-12-30)
    const ms = Date.UTC(1899, 11, 30) + Math.round(val) * 86400000;
    return new Date(ms).toISOString().slice(0, 10);
  }
  if (typeof val === "string") {
    const trimmed = val.trim();
    if (/^\d{4}-\d{2}-\d{2}/.test(trimmed)) return trimmed.slice(0, 10);
    const parsed = new Date(trimmed);
    if (!Number.isNaN(parsed.getTime())) {
      return parsed.toISOString().slice(0, 10);
    }
  }
  return new Date().toISOString().slice(0, 10);
}

function parseOptionalNumber(val: RawCell): number | undefined {
  if (typeof val === "number" && Number.isFinite(val)) return val;
  if (typeof val === "string") {
    const cleaned = val.replace(/[^0-9.\-]/g, "").trim();
    if (!cleaned) return undefined;
    const num = Number(cleaned);
    return Number.isFinite(num) ? num : undefined;
  }
  return undefined;
}

function findHeaderRow(rows: RawCell[][], keywords: string[]): {
  rowIndex: number;
  colMap: Map<string, number>;
} | null {
  for (let r = 0; r < Math.min(rows.length, 25); r++) {
    const row = rows[r] || [];
    const normalized = row.map((cell) =>
      String(cell ?? "")
        .trim()
        .toLowerCase()
    );
    const matches = keywords.filter((kw) =>
      normalized.some((cell) => cell === kw || cell.includes(kw))
    );
    if (matches.length >= 2) {
      const colMap = new Map<string, number>();
      normalized.forEach((h, idx) => {
        if (h) colMap.set(h, idx);
      });
      return { rowIndex: r, colMap };
    }
  }
  return null;
}

function pickCol(colMap: Map<string, number>, candidates: string[]): number {
  for (const cand of candidates) {
    for (const [header, idx] of colMap.entries()) {
      if (header === cand || header.includes(cand)) return idx;
    }
  }
  return -1;
}

function parseCsvRows(text: string): RawCell[][] {
  const rows: RawCell[][] = [];
  let row: string[] = [];
  let cur = "";
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"' && text[i + 1] === '"') {
        cur += '"';
        i += 1;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cur += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      row.push(cur);
      cur = "";
    } else if (ch === "\n") {
      row.push(cur);
      rows.push(row);
      row = [];
      cur = "";
    } else if (ch !== "\r") {
      cur += ch;
    }
  }
  if (cur.length > 0 || row.length > 0) {
    row.push(cur);
    rows.push(row);
  }
  return rows;
}

function slugExerciseId(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

export async function parseSpreadsheetImport(
  file: File,
  defaultProgramKey = "transform8",
  skipTemplateExamples = true
): Promise<ParsedSpreadsheetResult> {
  const warnings: string[] = [];
  const lowerName = file.name.toLowerCase();

  let sheets: { sheet: string; data: RawCell[][] }[] = [];
  if (lowerName.endsWith(".csv")) {
    const text = await file.text();
    const data = parseCsvRows(text);
    sheets = [{ sheet: "CSV", data }];
  } else {
    const rawSheets = await readXlsxFile(file);
    sheets = rawSheets.map((s) => ({
      sheet: s.sheet || "Sheet",
      data: (s.data || []) as RawCell[][],
    }));
  }

  const sessionGroupMap = new Map<string, ParsedImportSession>();
  const measurements: ParsedImportMeasurement[] = [];
  let totalWorkoutRows = 0;
  let skippedExampleRows = 0;

  for (const sheet of sheets) {
    const workoutHeader = findHeaderRow(sheet.data, ["exercise", "week"]);
    if (workoutHeader) {
      const { rowIndex, colMap } = workoutHeader;
      const cDate = pickCol(colMap, ["date"]);
      const cWeek = pickCol(colMap, ["week"]);
      const cDay = pickCol(colMap, ["day"]);
      const cEx = pickCol(colMap, ["exercise"]);
      const cProgram = pickCol(colMap, ["program"]);
      const cMode = pickCol(colMap, ["mode"]);
      const cSetNum = pickCol(colMap, ["set #", "setnum", "set"]);
      const cSetType = pickCol(colMap, ["set type", "settype"]);
      const cWeight = pickCol(colMap, ["weight"]);
      const cReps = pickCol(colMap, ["reps done", "reps"]);
      const cDur = pickCol(colMap, ["duration"]);
      const cRpe = pickCol(colMap, ["rpe"]);
      const cDone = pickCol(colMap, ["completed"]);
      const cNotes = pickCol(colMap, ["notes"]);

      for (let r = rowIndex + 1; r < sheet.data.length; r++) {
        const row = sheet.data[r] || [];
        const exName = cEx >= 0 ? String(row[cEx] ?? "").trim() : "";
        if (!exName) continue;

        const notes = cNotes >= 0 ? String(row[cNotes] ?? "").trim() : "";
        if (
          skipTemplateExamples &&
          (notes.toLowerCase() === "felt solid, form clean" ||
            exName.toLowerCase().includes("example"))
        ) {
          skippedExampleRows += 1;
          continue;
        }

        const sessionDate = cDate >= 0 ? normalizeDateCell(row[cDate]) : new Date().toISOString().slice(0, 10);
        const week = Math.max(
          1,
          Math.min(52, Math.round(parseOptionalNumber(cWeek >= 0 ? row[cWeek] : 1) || 1))
        );
        const dayRaw = cDay >= 0 ? String(row[cDay] ?? "A").trim() : "A";
        const dayId = dayRaw.replace(/^day\s+/i, "").trim() || "A";
        const programKey =
          (cProgram >= 0 ? String(row[cProgram] ?? "").trim() : "") || defaultProgramKey;
        const modeRaw = cMode >= 0 ? String(row[cMode] ?? "").trim().toLowerCase() : "";
        const mode: "home" | "gym" = modeRaw === "gym" ? "gym" : "home";
        const weightKg = Math.max(0, parseOptionalNumber(cWeight >= 0 ? row[cWeight] : 0) || 0);
        const reps = Math.max(0, Math.round(parseOptionalNumber(cReps >= 0 ? row[cReps] : 0) || 0));
        const durationSec = parseOptionalNumber(cDur >= 0 ? row[cDur] : undefined);
        const rpe = parseOptionalNumber(cRpe >= 0 ? row[cRpe] : undefined);
        const doneRaw = cDone >= 0 ? String(row[cDone] ?? "Y").trim().toLowerCase() : "y";
        const completed = doneRaw !== "n" && doneRaw !== "no" && doneRaw !== "false" && doneRaw !== "0";

        const setTypeRaw = cSetType >= 0 ? String(row[cSetType] ?? "working").trim().toLowerCase() : "working";
        const setType: SetType =
          setTypeRaw === "warmup" || setTypeRaw === "dropset" || setTypeRaw === "amrap"
            ? setTypeRaw
            : "working";

        const metricType: MetricType =
          durationSec && durationSec > 0 && reps === 0
            ? "seconds"
            : weightKg === 0 && reps > 0
            ? "reps"
            : "weight_reps";

        const sessionGroupKey = `${programKey}::${week}::${dayId}::${sessionDate}`;
        let sessionObj = sessionGroupMap.get(sessionGroupKey);
        if (!sessionObj) {
          sessionObj = {
            programKey,
            cycleNumber: 1,
            week,
            dayId,
            mode,
            sessionDate,
            completed: true,
            sessionRpe: rpe,
            notes: "",
            exercises: [],
          };
          sessionGroupMap.set(sessionGroupKey, sessionObj);
        }

        const exerciseId = slugExerciseId(exName);
        let exObj = sessionObj.exercises.find(
          (e) => e.exerciseName.toLowerCase() === exName.toLowerCase()
        );
        if (!exObj) {
          exObj = {
            exerciseId,
            exerciseName: exName,
            mode,
            metricType,
            sets: [],
            notes,
          };
          sessionObj.exercises.push(exObj);
        }

        const parsedSetNum = parseOptionalNumber(cSetNum >= 0 ? row[cSetNum] : undefined);
        const setNumber = parsedSetNum ? Math.round(parsedSetNum) : exObj.sets.length + 1;

        exObj.sets.push({
          setNumber,
          setType,
          metricType,
          weightKg,
          reps,
          durationSec: durationSec && durationSec > 0 ? Math.round(durationSec) : undefined,
          rpe,
          completed,
        });
        totalWorkoutRows += 1;
      }
      continue;
    }

    const measHeader = findHeaderRow(sheet.data, ["weight", "waist"]);
    if (measHeader) {
      const { rowIndex, colMap } = measHeader;
      const cDate = pickCol(colMap, ["date"]);
      const cWeek = pickCol(colMap, ["week"]);
      const cWeight = pickCol(colMap, ["weight"]);
      const cWaist = pickCol(colMap, ["waist"]);
      const cChest = pickCol(colMap, ["chest"]);
      const cArms = pickCol(colMap, ["arms", "arm"]);
      const cThighs = pickCol(colMap, ["thighs", "thigh", "hips", "hip"]);
      const cBf = pickCol(colMap, ["body fat", "bodyfat"]);
      const cNotes = pickCol(colMap, ["notes"]);

      for (let r = rowIndex + 1; r < sheet.data.length; r++) {
        const row = sheet.data[r] || [];
        const weightKg = parseOptionalNumber(cWeight >= 0 ? row[cWeight] : undefined);
        const waistCm = parseOptionalNumber(cWaist >= 0 ? row[cWaist] : undefined);
        const chestCm = parseOptionalNumber(cChest >= 0 ? row[cChest] : undefined);
        const armsCm = parseOptionalNumber(cArms >= 0 ? row[cArms] : undefined);
        const thighsCm = parseOptionalNumber(cThighs >= 0 ? row[cThighs] : undefined);
        const bodyFatPct = parseOptionalNumber(cBf >= 0 ? row[cBf] : undefined);
        const notes = cNotes >= 0 ? String(row[cNotes] ?? "").trim() : "";

        if (
          weightKg === undefined &&
          waistCm === undefined &&
          chestCm === undefined &&
          armsCm === undefined &&
          thighsCm === undefined
        ) {
          continue;
        }

        if (
          skipTemplateExamples &&
          notes.toLowerCase() === "week 1 baseline" &&
          weightKg === 78.5 &&
          waistCm === 92
        ) {
          skippedExampleRows += 1;
          continue;
        }

        const date = cDate >= 0 ? normalizeDateCell(row[cDate]) : new Date().toISOString().slice(0, 10);
        const week = Math.max(
          1,
          Math.min(52, Math.round(parseOptionalNumber(cWeek >= 0 ? row[cWeek] : 1) || 1))
        );

        measurements.push({
          date,
          week,
          weightKg,
          waistCm,
          chestCm,
          armsCm,
          thighsCm,
          bodyFatPct,
          notes,
        });
      }
    }
  }

  const sessions = Array.from(sessionGroupMap.values()).map((s) => ({
    ...s,
    phase: getPhaseForWeek(s.week).id,
  }));

  if (sessions.length === 0 && measurements.length === 0) {
    warnings.push(
      "No new workout or body measurement rows found. Check that columns include Date, Exercise, Weight/Reps or Weight/Waist."
    );
  }

  return {
    fileName: file.name,
    sessions,
    measurements,
    totalWorkoutRows,
    skippedExampleRows,
    warnings,
  };
}
