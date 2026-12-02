"use client";

import React, { useRef, useState } from "react";
import {
  Download,
  FileSpreadsheet,
  Upload,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";
import {
  exportMeasurementsCsv,
  exportProgressWorkbookXlsx,
  exportWorkoutLogsCsv,
  parseSpreadsheetImport,
  type ExportBenchmarkLike,
  type ExportMeasurementLike,
  type ExportPrLike,
  type ExportProgramLike,
  type ExportSessionLike,
  type ParsedSpreadsheetResult,
} from "@/lib/spreadsheet-sync";
import { useApp } from "@/context/AppContext";
import {
  getGuestMeasurements,
  saveGuestMeasurements,
  saveGuestSessionsBulk,
  type PendingSessionPayload,
} from "@/lib/offline-store";

interface SpreadsheetSyncPanelProps {
  athleteName: string;
  program?: ExportProgramLike | null;
  sessions: ExportSessionLike[];
  measurements: ExportMeasurementLike[];
  prs: ExportPrLike[];
  week1?: ExportBenchmarkLike;
  week8?: ExportBenchmarkLike;
  onImported: () => Promise<void> | void;
}

export function SpreadsheetSyncPanel({
  athleteName,
  program,
  sessions,
  measurements,
  prs,
  week1,
  week8,
  onImported,
}: SpreadsheetSyncPanelProps) {
  const { firebaseUser, authFetch, trainingPrefs } = useApp();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [exporting, setExporting] = useState(false);
  const [skipExamples, setSkipExamples] = useState(true);
  const [parsed, setParsed] = useState<ParsedSpreadsheetResult | null>(null);
  const [importing, setImporting] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{
    type: "ok" | "err";
    text: string;
  } | null>(null);

  async function handleExportXlsx() {
    setExporting(true);
    setStatusMsg(null);
    try {
      await exportProgressWorkbookXlsx({
        athleteName,
        program,
        sessions,
        measurements,
        prs,
        week1,
        week8,
      });
      setStatusMsg({
        type: "ok",
        text: "Downloaded 5-tab 8Shift Progress Workbook (.xlsx).",
      });
    } catch {
      setStatusMsg({ type: "err", text: "Failed to build XLSX workbook." });
    } finally {
      setExporting(false);
    }
  }

  async function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setStatusMsg(null);
    try {
      const result = await parseSpreadsheetImport(
        file,
        trainingPrefs.activeProgramKey || "transform8",
        skipExamples
      );
      setParsed(result);
    } catch {
      setStatusMsg({
        type: "err",
        text: "Could not read file. Use a valid .xlsx or .csv workbook.",
      });
    } finally {
      e.target.value = "";
    }
  }

  async function confirmImport() {
    if (!parsed) return;
    setImporting(true);
    setStatusMsg(null);
    try {
      if (firebaseUser) {
        const res = await authFetch("/api/import", {
          method: "POST",
          body: JSON.stringify({
            sessions: parsed.sessions,
            measurements: parsed.measurements,
          }),
        });
        if (!res.ok) throw new Error("Import API error");
        const data = await res.json();
        setStatusMsg({
          type: "ok",
          text: `Synced ${data.importedSessions} workout session(s) and ${data.importedMeasurements} measurement(s) to cloud.`,
        });
      } else {
        const nowIso = new Date().toISOString();
        const guestSessions: PendingSessionPayload[] = parsed.sessions.map((s, idx) => ({
          clientSessionId: `imp-${Date.now()}-${idx}`,
          programKey: s.programKey,
          cycleNumber: s.cycleNumber,
          week: s.week,
          dayId: s.dayId,
          mode: s.mode,
          sessionDate: s.sessionDate,
          startedAt: `${s.sessionDate}T12:00:00Z`,
          completedAt: nowIso,
          warmupCompleted: true,
          cooldownCompleted: true,
          exercises: s.exercises,
          sessionRpe: s.sessionRpe,
          notes: s.notes,
          completed: s.completed,
        }));
        saveGuestSessionsBulk(guestSessions);

        if (parsed.measurements.length > 0) {
          const existing = getGuestMeasurements();
          const map = new Map(existing.map((m) => [m.date, m]));
          parsed.measurements.forEach((m, i) => {
            map.set(m.date, {
              _id: `guest-m-${Date.now()}-${i}`,
              ...m,
            });
          });
          saveGuestMeasurements(
            Array.from(map.values()).sort((a, b) => a.date.localeCompare(b.date))
          );
        }

        setStatusMsg({
          type: "ok",
          text: `Saved ${guestSessions.length} workout session(s) and ${parsed.measurements.length} measurement(s) locally (sign in later to sync to cloud).`,
        });
      }
      setParsed(null);
      await onImported();
    } catch {
      setStatusMsg({
        type: "err",
        text: "Failed to import parsed rows. Please check file columns and retry.",
      });
    } finally {
      setImporting(false);
    }
  }

  return (
    <section className="rounded-2xl border border-zinc-800 bg-[#131318] p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-black flex items-center gap-2">
            <FileSpreadsheet className="w-5 h-5 text-lime-400" />
            Spreadsheet Sync (Excel &amp; CSV)
          </h2>
          <p className="text-xs text-zinc-400 mt-0.5">
            Compatible with <span className="text-zinc-200 font-semibold">TRANSFORM8-Progress-Tracker.xlsx</span> and clean CSV exports.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={handleExportXlsx}
            disabled={exporting}
            className="px-3 py-2 rounded-xl bg-lime-400 hover:bg-lime-300 text-zinc-950 text-xs font-black flex items-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5" />
            {exporting ? "Building..." : "Export .XLSX"}
          </button>
          <button
            type="button"
            onClick={() => exportWorkoutLogsCsv(sessions)}
            className="px-3 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs font-bold flex items-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5" />
            Workouts .CSV
          </button>
          <button
            type="button"
            onClick={() => exportMeasurementsCsv(measurements)}
            className="px-3 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs font-bold flex items-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5" />
            Body .CSV
          </button>
        </div>
      </div>

      {/* Import Box */}
      <div className="rounded-xl border border-dashed border-zinc-700 bg-zinc-900/50 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs text-zinc-300">
            <div className="font-bold text-white">
              Import Existing Excel / CSV Logs
            </div>
            <div className="text-[11px] text-zinc-400 mt-0.5">
              Drop in your filled <code className="text-zinc-300">TRANSFORM8-Progress-Tracker.xlsx</code> or exported workbook to backfill sessions &amp; body stats.
            </div>
          </div>

          <div className="flex items-center gap-3">
            <label className="flex items-center gap-1.5 text-[11px] text-zinc-400 cursor-pointer">
              <input
                type="checkbox"
                checked={skipExamples}
                onChange={(e) => setSkipExamples(e.target.checked)}
                className="accent-[#FF4D2D]"
              />
              Skip template sample rows
            </label>
            <input
              ref={fileInputRef}
              type="file"
              accept=".xlsx,.csv"
              onChange={handleFileSelect}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="px-3.5 py-2 rounded-xl bg-[#FF4D2D] hover:bg-[#ff6245] text-white text-xs font-black flex items-center gap-1.5"
            >
              <Upload className="w-3.5 h-3.5" />
              Choose .XLSX / .CSV
            </button>
          </div>
        </div>

        {parsed && (
          <div className="rounded-xl bg-zinc-950 border border-zinc-800 p-3.5 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div>
                <span className="font-bold text-white">{parsed.fileName}</span>
                <span className="text-zinc-400 ml-2">
                  → {parsed.sessions.length} workout session(s) ({parsed.totalWorkoutRows} set rows) ·{" "}
                  {parsed.measurements.length} body measurement(s)
                  {parsed.skippedExampleRows > 0
                    ? ` · skipped ${parsed.skippedExampleRows} template example row(s)`
                    : ""}
                </span>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setParsed(null)}
                  className="px-2.5 py-1 rounded-lg bg-zinc-800 text-zinc-300 text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={
                    importing ||
                    (parsed.sessions.length === 0 && parsed.measurements.length === 0)
                  }
                  onClick={confirmImport}
                  className="px-3 py-1 rounded-lg bg-lime-400 hover:bg-lime-300 disabled:opacity-50 text-zinc-950 text-xs font-black"
                >
                  {importing ? "Importing..." : "Confirm Import"}
                </button>
              </div>
            </div>
            {parsed.warnings.map((w, idx) => (
              <div key={idx} className="text-[11px] text-amber-300">
                {w}
              </div>
            ))}
          </div>
        )}

        {statusMsg && (
          <div
            className={`text-xs flex items-center gap-1.5 font-semibold ${
              statusMsg.type === "ok" ? "text-lime-400" : "text-rose-400"
            }`}
          >
            {statusMsg.type === "ok" ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0" />
            )}
            <span>{statusMsg.text}</span>
          </div>
        )}
      </div>
    </section>
  );
}
