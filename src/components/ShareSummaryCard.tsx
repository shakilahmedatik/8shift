"use client";

import React, { useEffect, useRef, useState } from "react";
import { Download, Share2, X, Check } from "lucide-react";

export interface ShareCardPayload {
  kind: "retest" | "pr" | "workout" | "split";
  athleteName: string;
  stageLabel: string;
  programName: string;
  headline: string;
  subline: string;
  metrics: { label: string; value: string; accent?: string }[];
  footerStat: string;
}

export function ShareSummaryCardModal({
  payload,
  onClose,
}: {
  payload: ShareCardPayload;
  onClose: () => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const W = 1080;
    const H = 1280;
    canvas.width = W;
    canvas.height = H;

    // Background dark athletic gradient
    const bgGrad = ctx.createLinearGradient(0, 0, W, H);
    bgGrad.addColorStop(0, "#0A0A0C");
    bgGrad.addColorStop(0.55, "#131318");
    bgGrad.addColorStop(1, "#1F1210");
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, W, H);

    // Subtle accent glow
    const glow = ctx.createRadialGradient(W - 140, 140, 20, W - 140, 140, 420);
    glow.addColorStop(0, "rgba(255, 77, 45, 0.25)");
    glow.addColorStop(1, "rgba(255, 77, 45, 0)");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, W, H);

    // Border card frame
    ctx.strokeStyle = "#27272A";
    ctx.lineWidth = 3;
    ctx.strokeRect(48, 48, W - 96, H - 96);

    // Brand badge
    ctx.fillStyle = "#FF4D2D";
    ctx.fillRect(96, 104, 68, 68);
    ctx.fillStyle = "#FFFFFF";
    ctx.font = "900 32px system-ui, -apple-system, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("8S", 130, 138);

    ctx.textAlign = "left";
    ctx.font = "900 38px system-ui, -apple-system, sans-serif";
    ctx.fillStyle = "#FFFFFF";
    ctx.fillText("8SHIFT", 184, 130);
    ctx.fillStyle = "#A1A1AA";
    ctx.font = "600 22px system-ui, -apple-system, sans-serif";
    ctx.fillText(payload.stageLabel.toUpperCase(), 184, 162);

    // Program Pill
    ctx.fillStyle = "rgba(163, 230, 53, 0.14)";
    ctx.fillRect(96, 224, W - 192, 54);
    ctx.fillStyle = "#A3E635";
    ctx.font = "700 22px system-ui, -apple-system, sans-serif";
    ctx.fillText(payload.programName.toUpperCase(), 120, 251);

    // Headline
    ctx.fillStyle = "#FFFFFF";
    ctx.font = "900 62px system-ui, -apple-system, sans-serif";
    ctx.fillText(payload.headline, 96, 355);

    ctx.fillStyle = "#A1A1AA";
    ctx.font = "600 28px system-ui, -apple-system, sans-serif";
    ctx.fillText(payload.subline, 96, 415);

    // Metrics grid (2 columns)
    const startY = 490;
    const cardW = (W - 192 - 28) / 2;
    const cardH = 220;

    payload.metrics.slice(0, 4).forEach((m, idx) => {
      const col = idx % 2;
      const row = Math.floor(idx / 2);
      const x = 96 + col * (cardW + 28);
      const y = startY + row * (cardH + 28);

      ctx.fillStyle = "#18181D";
      ctx.fillRect(x, y, cardW, cardH);
      ctx.strokeStyle = "#2E2E36";
      ctx.lineWidth = 2;
      ctx.strokeRect(x, y, cardW, cardH);

      ctx.fillStyle = "#A1A1AA";
      ctx.font = "700 24px system-ui, -apple-system, sans-serif";
      ctx.fillText(m.label, x + 28, y + 60);

      ctx.fillStyle = m.accent || "#FFFFFF";
      ctx.font = "900 54px system-ui, -apple-system, sans-serif";
      ctx.fillText(m.value, x + 28, y + 145);
    });

    // Footer bar
    ctx.fillStyle = "#FF4D2D";
    ctx.fillRect(96, H - 220, W - 192, 4);

    ctx.fillStyle = "#FFFFFF";
    ctx.font = "800 30px system-ui, -apple-system, sans-serif";
    ctx.fillText(payload.athleteName, 96, H - 155);

    ctx.fillStyle = "#A1A1AA";
    ctx.font = "600 24px system-ui, -apple-system, sans-serif";
    ctx.fillText(payload.footerStat, 96, H - 110);
  }, [payload]);

  function handleDownloadPng() {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const url = canvas.toDataURL("image/png");
    const a = document.createElement("a");
    a.href = url;
    a.download = `8shift-${payload.kind}-card.png`;
    a.click();
  }

  async function handleShareText() {
    const summary = [
      `8Shift · ${payload.headline}`,
      `${payload.athleteName} (${payload.programName})`,
      ...payload.metrics.map((m) => `• ${m.label}: ${m.value}`),
      payload.footerStat,
    ].join("\n");

    try {
      if (navigator.share) {
        await navigator.share({ title: payload.headline, text: summary });
        return;
      }
      await navigator.clipboard.writeText(summary);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore cancelled share
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={payload.headline}
      onClick={onClose}
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-2xl border border-zinc-800 bg-[#131318] p-4 space-y-4"
      >
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-black">Shareable Result Card</h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-zinc-800 text-zinc-400"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <canvas
          ref={canvasRef}
          className="w-full aspect-[27/32] rounded-xl border border-zinc-800 bg-[#0A0A0C]"
        />

        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={handleDownloadPng}
            className="py-2.5 px-3 rounded-xl bg-[#FF4D2D] hover:bg-[#ff6245] text-white text-xs font-black flex items-center justify-center gap-1.5"
          >
            <Download className="w-4 h-4" />
            Download PNG
          </button>
          <button
            type="button"
            onClick={handleShareText}
            className="py-2.5 px-3 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-100 text-xs font-bold flex items-center justify-center gap-1.5"
          >
            {copied ? (
              <>
                <Check className="w-4 h-4 text-lime-400" />
                Copied Summary
              </>
            ) : (
              <>
                <Share2 className="w-4 h-4" />
                Share / Copy
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
