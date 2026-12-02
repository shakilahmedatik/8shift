"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  Timer,
  Play,
  Square,
  RotateCcw,
  ChevronDown,
  ChevronUp,
  Volume2,
  VolumeX,
} from "lucide-react";
import { speakCue, stopSpeechCues } from "@/lib/speech-cues";

type TimerMode = "emom" | "amrap" | "tabata";

interface IntervalTimerDockProps {
  onBeep: (freq?: number, dur?: number) => void;
  onVibrate: () => void;
}

export function IntervalTimerDock({ onBeep, onVibrate }: IntervalTimerDockProps) {
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<TimerMode>("emom");
  const [rounds, setRounds] = useState(8);
  const [amrapMin, setAmrapMin] = useState(8);

  const [running, setRunning] = useState(false);
  const [currentRound, setCurrentRound] = useState(1);
  const [phase, setPhase] = useState<"work" | "rest">("work");
  const [secondsLeft, setSecondsLeft] = useState(60);
  const [voiceEnabled, setVoiceEnabled] = useState(true);
  const lastSpokenRef = useRef<string>("");

  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev > 1) return prev - 1;

        if (mode === "amrap") {
          onBeep(960, 0.35);
          onVibrate();
          setRunning(false);
          return 0;
        }

        if (mode === "emom") {
          if (currentRound >= rounds) {
            onBeep(960, 0.35);
            onVibrate();
            setRunning(false);
            return 0;
          }
          onBeep(880, 0.22);
          setCurrentRound((r) => r + 1);
          return 60;
        }

        // Tabata: 20s work / 10s rest
        if (phase === "work") {
          onBeep(660, 0.2);
          setPhase("rest");
          return 10;
        }
        if (currentRound >= rounds) {
          onBeep(960, 0.35);
          onVibrate();
          setRunning(false);
          return 0;
        }
        onBeep(920, 0.22);
        setPhase("work");
        setCurrentRound((r) => r + 1);
        return 20;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [running, mode, phase, currentRound, rounds, onBeep, onVibrate]);

  useEffect(() => {
    if (!voiceEnabled || !running) return;
    const key = `${mode}:${currentRound}:${phase}:${secondsLeft}`;
    if (lastSpokenRef.current === key) return;

    if (secondsLeft >= 1 && secondsLeft <= 3) {
      lastSpokenRef.current = key;
      speakCue(String(secondsLeft), true);
    } else if (mode === "tabata" && phase === "rest" && secondsLeft === 10) {
      lastSpokenRef.current = key;
      speakCue("Rest", true);
    } else if (mode === "tabata" && phase === "work" && secondsLeft === 20 && currentRound > 1) {
      lastSpokenRef.current = key;
      speakCue(`Round ${currentRound}, work`, true);
    } else if (mode === "emom" && secondsLeft === 60 && currentRound > 1) {
      lastSpokenRef.current = key;
      speakCue(`Round ${currentRound}`, true);
    }
  }, [running, mode, currentRound, phase, secondsLeft, voiceEnabled]);

  useEffect(() => {
    return () => stopSpeechCues();
  }, []);

  function startTimer() {
    lastSpokenRef.current = "";
    setCurrentRound(1);
    setPhase("work");
    setSecondsLeft(
      mode === "emom" ? 60 : mode === "tabata" ? 20 : Math.max(1, amrapMin) * 60
    );
    setRunning(true);
    onBeep(880, 0.16);
    speakCue(
      mode === "emom"
        ? `Start ${rounds} minute EMOM`
        : mode === "tabata"
        ? `Start Tabata, ${rounds} rounds. Work!`
        : `Start ${amrapMin} minute AMRAP`,
      voiceEnabled
    );
  }

  function stopTimer() {
    setRunning(false);
    stopSpeechCues();
  }

  const mm = Math.floor(secondsLeft / 60);
  const ss = String(secondsLeft % 60).padStart(2, "0");

  return (
    <div className="rounded-2xl border border-zinc-800 bg-[#131318] overflow-hidden">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="w-full px-4 py-3 flex items-center justify-between text-left"
      >
        <div className="flex items-center gap-2">
          <Timer className="w-4 h-4 text-[#FF4D2D]" />
          <span className="font-bold text-sm">
            Conditioning Timer (EMOM · AMRAP · Tabata)
          </span>
          {running && (
            <span className="px-2 py-0.5 rounded-full bg-[#FF4D2D]/20 text-[#FF4D2D] text-[10px] font-black uppercase animate-pulse">
              {mode} · {mm}:{ss}
            </span>
          )}
        </div>
        {open ? (
          <ChevronUp className="w-4 h-4 text-zinc-400" />
        ) : (
          <ChevronDown className="w-4 h-4 text-zinc-400" />
        )}
      </button>

      {open && (
        <div className="px-4 pb-4 pt-3 border-t border-zinc-800/80 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex rounded-xl border border-zinc-800 bg-zinc-900 p-0.5 text-xs font-bold">
              {(
                [
                  { id: "emom", label: "EMOM (60s)" },
                  { id: "amrap", label: "AMRAP" },
                  { id: "tabata", label: "Tabata 20/10" },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  disabled={running}
                  onClick={() => {
                    setMode(m.id);
                    setSecondsLeft(m.id === "emom" ? 60 : m.id === "tabata" ? 20 : amrapMin * 60);
                  }}
                  className={`px-3 py-1.5 rounded-lg transition ${
                    mode === m.id
                      ? "bg-[#FF4D2D] text-white"
                      : "text-zinc-400 hover:text-white"
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>

            {mode === "amrap" ? (
              <label className="flex items-center gap-1.5 text-xs text-zinc-300">
                <span>Minutes:</span>
                <input
                  type="number"
                  min={1}
                  max={60}
                  disabled={running}
                  value={amrapMin}
                  onChange={(e) => {
                    const v = Math.max(1, Math.min(60, Number(e.target.value) || 5));
                    setAmrapMin(v);
                    setSecondsLeft(v * 60);
                  }}
                  className="w-14 rounded-lg bg-zinc-950 border border-zinc-800 px-2 py-1 text-xs font-bold text-center"
                />
              </label>
            ) : (
              <label className="flex items-center gap-1.5 text-xs text-zinc-300">
                <span>Rounds:</span>
                <input
                  type="number"
                  min={1}
                  max={30}
                  disabled={running}
                  value={rounds}
                  onChange={(e) =>
                    setRounds(Math.max(1, Math.min(30, Number(e.target.value) || 8)))
                  }
                  className="w-14 rounded-lg bg-zinc-950 border border-zinc-800 px-2 py-1 text-xs font-bold text-center"
                />
              </label>
            )}
          </div>

          <div className="rounded-xl border border-zinc-800 bg-zinc-950 p-3 flex items-center justify-between gap-3">
            <div>
              <div className="text-[11px] font-bold uppercase text-zinc-400">
                {mode === "amrap"
                  ? "Countdown"
                  : mode === "tabata"
                  ? `Round ${currentRound}/${rounds} · ${phase === "work" ? "WORK" : "REST"}`
                  : `Round ${currentRound}/${rounds}`}
              </div>
              <div
                className={`text-3xl font-black font-mono ${
                  mode === "tabata" && phase === "rest" ? "text-sky-400" : "text-white"
                }`}
              >
                {mm}:{ss}
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  const next = !voiceEnabled;
                  setVoiceEnabled(next);
                  if (!next) stopSpeechCues();
                }}
                className={`inline-flex items-center gap-1 px-2.5 py-2 rounded-xl border text-[11px] font-bold transition ${
                  voiceEnabled
                    ? "border-lime-400/40 bg-lime-400/10 text-lime-300"
                    : "border-zinc-800 bg-zinc-900 text-zinc-400"
                }`}
                title="Toggle spoken coaching cues"
              >
                {voiceEnabled ? (
                  <Volume2 className="w-3.5 h-3.5" />
                ) : (
                  <VolumeX className="w-3.5 h-3.5" />
                )}
              </button>
              {running ? (
                <button
                  type="button"
                  onClick={stopTimer}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-500/20 border border-rose-500/40 text-rose-200 text-xs font-black"
                >
                  <Square className="w-3.5 h-3.5 fill-current" />
                  Stop
                </button>
              ) : (
                <button
                  type="button"
                  onClick={startTimer}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#FF4D2D] hover:bg-[#ff6245] text-white text-xs font-black"
                >
                  <Play className="w-3.5 h-3.5 fill-current" />
                  Start
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setRunning(false);
                  setCurrentRound(1);
                  setPhase("work");
                  setSecondsLeft(
                    mode === "emom" ? 60 : mode === "tabata" ? 20 : amrapMin * 60
                  );
                }}
                className="p-2 rounded-xl border border-zinc-800 bg-zinc-900 text-zinc-400 hover:text-white"
                title="Reset timer"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
