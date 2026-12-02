"use client";

import React, { useEffect, useState } from "react";
import { Download, Share, PlusSquare, Smartphone, X, MoreVertical } from "lucide-react";
import { useHydrated } from "@/lib/use-hydrated";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
}

const DISMISS_KEY = "8shift_pwa_guide_dismissed_at";
const SNOOZE_MS = 3 * 24 * 60 * 60 * 1000;

export function PwaManager() {
  const hydrated = useHydrated();
  const [deferredPrompt, setDeferredPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  const [isIos, setIsIos] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const [showSteps, setShowSteps] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;

    if ("serviceWorker" in navigator) {
      if (process.env.NODE_ENV !== "production") {
        navigator.serviceWorker
          .getRegistrations()
          .then((regs) => Promise.all(regs.map((r) => r.unregister())))
          .catch(() => {});
        if ("caches" in window) {
          caches
            .keys()
            .then((keys) => Promise.all(keys.map((k) => caches.delete(k))))
            .catch(() => {});
        }
      } else {
        navigator.serviceWorker.register("/sw.js").catch(() => {});
      }
    }

    const standalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      Boolean((window.navigator as { standalone?: boolean }).standalone);
    const ua = navigator.userAgent || "";
    const iosDetected =
      /iphone|ipad|ipod/i.test(ua) ||
      (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    const mobileDetected =
      /android|iphone|ipad|ipod|mobile/i.test(ua) ||
      window.matchMedia("(max-width: 767px)").matches;

    let snoozed = false;
    try {
      const raw = localStorage.getItem(DISMISS_KEY);
      if (raw && Date.now() - Number(raw) < SNOOZE_MS) {
        snoozed = true;
      }
    } catch {
      snoozed = false;
    }

    const initTimer = window.setTimeout(() => {
      setIsInstalled(standalone);
      setIsIos(iosDetected);
      setIsMobile(mobileDetected);
      setDismissed(snoozed);
    }, 0);

    const onBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    const onAppInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
      setDismissed(true);
    };

    const onOpenGuide = () => {
      setDismissed(false);
      setShowSteps(true);
    };

    window.addEventListener("beforeinstallprompt", onBeforeInstallPrompt);
    window.addEventListener("appinstalled", onAppInstalled);
    window.addEventListener("8shift:open-pwa-guide", onOpenGuide);

    return () => {
      window.clearTimeout(initTimer);
      window.removeEventListener("beforeinstallprompt", onBeforeInstallPrompt);
      window.removeEventListener("appinstalled", onAppInstalled);
      window.removeEventListener("8shift:open-pwa-guide", onOpenGuide);
    };
  }, []);

  if (!hydrated || isInstalled || dismissed || (!isMobile && !deferredPrompt)) {
    return null;
  }

  function handleDismiss() {
    setDismissed(true);
    try {
      localStorage.setItem(DISMISS_KEY, String(Date.now()));
    } catch {
      // ignore storage errors
    }
  }

  async function handleInstallClick() {
    if (!deferredPrompt) {
      setShowSteps((prev) => !prev);
      return;
    }
    try {
      await deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      if (choice.outcome === "accepted") {
        setIsInstalled(true);
      }
      setDeferredPrompt(null);
    } catch {
      setShowSteps(true);
    }
  }

  return (
    <aside
      aria-label="Install 8Shift mobile app"
      className="md:hidden fixed bottom-[72px] inset-x-3 z-40 max-w-md mx-auto rounded-2xl border border-zinc-700/80 bg-[#14141b]/95 backdrop-blur-lg p-3.5 shadow-2xl"
    >
      <div className="flex items-start justify-between gap-2.5">
        <div className="flex items-start gap-2.5 min-w-0">
          <div className="h-9 w-9 rounded-xl bg-[#FF4D2D] text-white font-black text-xs flex items-center justify-center shrink-0">
            8S
          </div>
          <div className="min-w-0">
            <div className="text-xs font-extrabold text-white flex items-center gap-1.5">
              <Smartphone className="w-3.5 h-3.5 text-[#FF4D2D]" />
              Install 8Shift Mobile App
            </div>
            <p className="text-[11px] text-zinc-400 leading-snug mt-0.5">
              {deferredPrompt
                ? "Install for full-screen workouts, offline drafts & quick gym access."
                : isIos
                ? "Add 8Shift to your iPhone Home Screen for offline gym mode."
                : "Add 8Shift to your Home screen for instant launch & offline tracking."}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleDismiss}
          aria-label="Dismiss install guide"
          className="p-1 rounded-lg text-zinc-500 hover:text-zinc-200 transition shrink-0"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="mt-2.5 flex flex-wrap items-center gap-2">
        {deferredPrompt ? (
          <button
            type="button"
            onClick={() => void handleInstallClick()}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#FF4D2D] hover:bg-[#ff6245] text-white text-xs font-black transition"
          >
            <Download className="w-3.5 h-3.5" />
            Install App
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setShowSteps((s) => !s)}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#FF4D2D] hover:bg-[#ff6245] text-white text-xs font-black transition"
          >
            <Download className="w-3.5 h-3.5" />
            {showSteps ? "Hide Steps" : "How to Install"}
          </button>
        )}

        <button
          type="button"
          onClick={handleDismiss}
          className="px-3 py-1.5 rounded-xl border border-zinc-800 bg-zinc-900/70 text-[11px] font-semibold text-zinc-400 hover:text-zinc-200 transition"
        >
          Later
        </button>
      </div>

      {showSteps && !deferredPrompt && (
        <ol className="mt-2.5 pt-2.5 border-t border-zinc-800/80 space-y-1.5 text-[11px] text-zinc-300">
          {isIos ? (
            <>
              <li className="flex items-center gap-2">
                <Share className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                <span>
                  1. Tap Safari&apos;s <strong className="text-white">Share</strong> icon at the
                  bottom/top bar.
                </span>
              </li>
              <li className="flex items-center gap-2">
                <PlusSquare className="w-3.5 h-3.5 text-lime-400 shrink-0" />
                <span>
                  2. Scroll down and tap{" "}
                  <strong className="text-white">Add to Home Screen</strong>, then tap Add.
                </span>
              </li>
            </>
          ) : (
            <>
              <li className="flex items-center gap-2">
                <MoreVertical className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                <span>
                  1. Tap your browser menu (<strong className="text-white">⋮</strong> or{" "}
                  <strong className="text-white">Share</strong>).
                </span>
              </li>
              <li className="flex items-center gap-2">
                <PlusSquare className="w-3.5 h-3.5 text-lime-400 shrink-0" />
                <span>
                  2. Tap <strong className="text-white">Install app</strong> or{" "}
                  <strong className="text-white">Add to Home screen</strong>.
                </span>
              </li>
            </>
          )}
        </ol>
      )}
    </aside>
  );
}
