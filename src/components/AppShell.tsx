"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Dumbbell,
  Calendar,
  TrendingUp,
  Library,
  Trophy,
  ShieldCheck,
  LogIn,
  LogOut,
  Home as HomeIcon,
  Building2,
  WifiOff,
  RefreshCw,
  Layers,
  Sliders,
  BookOpen,
  Zap,
  ChevronDown,
  Smartphone,
  Wrench,
  Ban,
} from "lucide-react";
import { useApp } from "@/context/AppContext";
import { useHydrated } from "@/lib/use-hydrated";

type DropdownKey = "training" | "progress" | "account" | null;

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const hydrated = useHydrated();
  const {
    firebaseUser,
    authLoading,
    isFirebaseConfigured,
    profile,
    banStatus,
    weightUnit,
    setWeightUnit,
    isOnline,
    pendingSyncCount,
    guestSessionCount,
    syncOfflineSessions,
    claimGuestSessions,
    discardGuestSessions,
    loginWithGoogle,
    logout,
    updateProfile,
  } = useApp();

  const [openMenu, setOpenMenu] = useState<DropdownKey>(null);
  const [claimingGuest, setClaimingGuest] = useState(false);
  const [claimedCountNotice, setClaimedCountNotice] = useState<number | null>(null);
  const headerRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!openMenu) return;
    const onPointerDown = (e: MouseEvent | TouchEvent) => {
      if (headerRef.current && !headerRef.current.contains(e.target as Node)) {
        setOpenMenu(null);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpenMenu(null);
    };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("touchstart", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("touchstart", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [openMenu]);

  const isAdmin = Boolean(profile?.isAdmin || profile?.role === "admin");
  const mode = profile?.defaultMode || "home";
  const isSignedIn = hydrated && Boolean(firebaseUser);

  const isTrainingActive =
    pathname.startsWith("/programs") ||
    pathname === "/generate" ||
    pathname === "/calendar";
  const isProgressActive =
    pathname === "/progress" ||
    pathname === "/leaderboard" ||
    pathname === "/blueprint";

  const mobileNavItems = isSignedIn
    ? [
        { href: "/", label: "Today", icon: Dumbbell },
        { href: "/programs", label: "Tracks", icon: Layers },
        { href: "/library", label: "Library", icon: Library },
        { href: "/progress", label: "Progress", icon: TrendingUp },
        { href: "/leaderboard", label: "Ranks", icon: Trophy },
      ]
    : [
        { href: "/", label: "Home", icon: Dumbbell },
        { href: "/library", label: "Library", icon: Library },
        { href: "/leaderboard", label: "Rankings", icon: Trophy },
      ];

  const closeMenu = () => setOpenMenu(null);
  const toggleMenu = (key: Exclude<DropdownKey, null>) =>
    setOpenMenu((prev) => (prev === key ? null : key));

  const displayName =
    profile?.displayName || firebaseUser?.displayName || "Athlete";

  return (
    <div className="min-h-screen bg-[#0A0A0C] text-zinc-100 flex flex-col pb-20 md:pb-0">
      {/* Top Header */}
      <header
        ref={headerRef}
        className="sticky top-0 z-40 border-b border-zinc-800/80 bg-[#0A0A0C]/90 backdrop-blur-md"
      >
        <div className="max-w-5xl mx-auto px-4 h-14 flex items-center justify-between gap-3">
          {/* Brand */}
          <Link
            href="/"
            onClick={closeMenu}
            className="flex items-center gap-2 shrink-0"
          >
            <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-[#FF4D2D] text-xs font-black text-white">
              8S
            </span>
            <span className="font-extrabold tracking-tight text-base">
              8<span className="text-[#FF4D2D]">Shift</span>
            </span>
          </Link>

          {/* Desktop Nav */}
          <nav className="hidden md:flex items-center gap-1">
            {isSignedIn ? (
              <>
                <Link
                  href="/"
                  onClick={closeMenu}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium transition ${
                    pathname === "/"
                      ? "bg-zinc-800 text-white"
                      : "text-zinc-400 hover:text-zinc-100 hover:bg-zinc-900"
                  }`}
                >
                  <Dumbbell className="w-4 h-4" />
                  Today
                </Link>

                {/* Training Dropdown */}
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => toggleMenu("training")}
                    aria-expanded={openMenu === "training"}
                    aria-haspopup="menu"
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium transition ${
                      isTrainingActive || openMenu === "training"
                        ? "bg-zinc-800 text-white"
                        : "text-zinc-400 hover:text-zinc-100 hover:bg-zinc-900"
                    }`}
                  >
                    <Layers className="w-4 h-4" />
                    Training
                    <ChevronDown
                      className={`w-3.5 h-3.5 transition-transform ${
                        openMenu === "training" ? "rotate-180" : ""
                      }`}
                    />
                  </button>

                  {openMenu === "training" && (
                    <div
                      role="menu"
                      className="absolute left-0 top-full mt-2 w-60 rounded-2xl border border-zinc-800 bg-[#121217]/95 backdrop-blur-xl p-1.5 shadow-2xl z-50 space-y-0.5"
                    >
                      <Link
                        href="/programs"
                        onClick={closeMenu}
                        role="menuitem"
                        className="flex items-start gap-2.5 px-3 py-2 rounded-xl hover:bg-zinc-800/80 transition"
                      >
                        <Layers className="w-4 h-4 text-lime-400 shrink-0 mt-0.5" />
                        <div>
                          <div className="text-xs font-bold text-white">Programs &amp; Tracks</div>
                          <div className="text-[11px] text-zinc-400">Browse all 9 splits</div>
                        </div>
                      </Link>
                      <Link
                        href="/programs?tab=express"
                        onClick={closeMenu}
                        role="menuitem"
                        className="flex items-start gap-2.5 px-3 py-2 rounded-xl hover:bg-zinc-800/80 transition"
                      >
                        <Zap className="w-4 h-4 text-[#FF4D2D] shrink-0 mt-0.5" />
                        <div>
                          <div className="text-xs font-bold text-white">Quick Session</div>
                          <div className="text-[11px] text-zinc-400">15–60 min on-demand builder</div>
                        </div>
                      </Link>
                      <Link
                        href="/programs/builder"
                        onClick={closeMenu}
                        role="menuitem"
                        className="flex items-start gap-2.5 px-3 py-2 rounded-xl hover:bg-zinc-800/80 transition"
                      >
                        <Wrench className="w-4 h-4 text-sky-400 shrink-0 mt-0.5" />
                        <div>
                          <div className="text-xs font-bold text-white">Split Builder</div>
                          <div className="text-[11px] text-zinc-400">Design a custom program</div>
                        </div>
                      </Link>
                      <Link
                        href="/calendar"
                        onClick={closeMenu}
                        role="menuitem"
                        className="flex items-start gap-2.5 px-3 py-2 rounded-xl hover:bg-zinc-800/80 transition"
                      >
                        <Calendar className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                        <div>
                          <div className="text-xs font-bold text-white">Schedule &amp; Plan</div>
                          <div className="text-[11px] text-zinc-400">8-week calendar &amp; shifts</div>
                        </div>
                      </Link>
                    </div>
                  )}
                </div>

                <Link
                  href="/library"
                  onClick={closeMenu}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium transition ${
                    pathname === "/library"
                      ? "bg-zinc-800 text-white"
                      : "text-zinc-400 hover:text-zinc-100 hover:bg-zinc-900"
                  }`}
                >
                  <Library className="w-4 h-4" />
                  Library
                </Link>

                {/* Progress Dropdown */}
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => toggleMenu("progress")}
                    aria-expanded={openMenu === "progress"}
                    aria-haspopup="menu"
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium transition ${
                      isProgressActive || openMenu === "progress"
                        ? "bg-zinc-800 text-white"
                        : "text-zinc-400 hover:text-zinc-100 hover:bg-zinc-900"
                    }`}
                  >
                    <TrendingUp className="w-4 h-4" />
                    Progress
                    <ChevronDown
                      className={`w-3.5 h-3.5 transition-transform ${
                        openMenu === "progress" ? "rotate-180" : ""
                      }`}
                    />
                  </button>

                  {openMenu === "progress" && (
                    <div
                      role="menu"
                      className="absolute left-0 top-full mt-2 w-60 rounded-2xl border border-zinc-800 bg-[#121217]/95 backdrop-blur-xl p-1.5 shadow-2xl z-50 space-y-0.5"
                    >
                      <Link
                        href="/progress"
                        onClick={closeMenu}
                        role="menuitem"
                        className="flex items-start gap-2.5 px-3 py-2 rounded-xl hover:bg-zinc-800/80 transition"
                      >
                        <TrendingUp className="w-4 h-4 text-[#FF4D2D] shrink-0 mt-0.5" />
                        <div>
                          <div className="text-xs font-bold text-white">Analytics &amp; PRs</div>
                          <div className="text-[11px] text-zinc-400">Volume, e1RM curves &amp; stats</div>
                        </div>
                      </Link>
                      <Link
                        href="/leaderboard"
                        onClick={closeMenu}
                        role="menuitem"
                        className="flex items-start gap-2.5 px-3 py-2 rounded-xl hover:bg-zinc-800/80 transition"
                      >
                        <Trophy className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                        <div>
                          <div className="text-xs font-bold text-white">Rankings</div>
                          <div className="text-[11px] text-zinc-400">Cohort &amp; streak leaderboard</div>
                        </div>
                      </Link>
                      <Link
                        href="/programs?tab=guide"
                        onClick={closeMenu}
                        role="menuitem"
                        className="flex items-start gap-2.5 px-3 py-2 rounded-xl hover:bg-zinc-800/80 transition"
                      >
                        <BookOpen className="w-4 h-4 text-lime-400 shrink-0 mt-0.5" />
                        <div>
                          <div className="text-xs font-bold text-white">Training Guide</div>
                          <div className="text-[11px] text-zinc-400">4-phase progression system</div>
                        </div>
                      </Link>
                    </div>
                  )}
                </div>
              </>
            ) : (
              <>
                <Link
                  href="/"
                  onClick={closeMenu}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium transition ${
                    pathname === "/"
                      ? "bg-zinc-800 text-white"
                      : "text-zinc-400 hover:text-zinc-100 hover:bg-zinc-900"
                  }`}
                >
                  <Dumbbell className="w-4 h-4" />
                  Home
                </Link>
                <Link
                  href="/library"
                  onClick={closeMenu}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium transition ${
                    pathname === "/library"
                      ? "bg-zinc-800 text-white"
                      : "text-zinc-400 hover:text-zinc-100 hover:bg-zinc-900"
                  }`}
                >
                  <Library className="w-4 h-4" />
                  Library
                </Link>
                <Link
                  href="/leaderboard"
                  onClick={closeMenu}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium transition ${
                    pathname === "/leaderboard"
                      ? "bg-zinc-800 text-white"
                      : "text-zinc-400 hover:text-zinc-100 hover:bg-zinc-900"
                  }`}
                >
                  <Trophy className="w-4 h-4" />
                  Rankings
                </Link>
              </>
            )}
          </nav>

          {/* Right Controls */}
          <div className="flex items-center gap-2 shrink-0">
            {hydrated && !isOnline && (
              <span
                className="flex items-center gap-1 px-2 py-1 rounded-full text-[11px] font-bold bg-amber-500/15 text-amber-300 border border-amber-500/30"
                title="Offline mode — drafts & completed workouts save locally"
              >
                <WifiOff className="w-3 h-3" />
                <span className="hidden sm:inline">Offline</span>
              </span>
            )}

            {isSignedIn && pendingSyncCount > 0 && isOnline && (
              <button
                type="button"
                onClick={() => void syncOfflineSessions()}
                className="flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-sky-500/15 text-sky-300 border border-sky-500/30"
                title="Sync offline workouts to cloud"
              >
                <RefreshCw className="w-3 h-3" />
                <span>Sync {pendingSyncCount}</span>
              </button>
            )}

            {!hydrated || authLoading ? (
              <div className="w-8 h-8 rounded-full bg-zinc-800 animate-pulse" />
            ) : isSignedIn && firebaseUser ? (
              <div className="relative">
                <button
                  type="button"
                  onClick={() => toggleMenu("account")}
                  aria-expanded={openMenu === "account"}
                  aria-haspopup="menu"
                  aria-label="Open account and preferences menu"
                  className="flex items-center gap-1.5 pl-1 pr-2 py-1 rounded-full border border-zinc-800 bg-zinc-900 hover:border-zinc-600 text-xs text-zinc-200 transition"
                >
                  {firebaseUser.photoURL ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={firebaseUser.photoURL}
                      alt={displayName}
                      className="w-6 h-6 rounded-full"
                    />
                  ) : (
                    <span className="w-6 h-6 rounded-full bg-[#FF4D2D] flex items-center justify-center text-[10px] font-bold text-white">
                      {(firebaseUser.email || "U")[0].toUpperCase()}
                    </span>
                  )}
                  <span className="hidden sm:inline font-semibold max-w-[96px] truncate">
                    {displayName.split(" ")[0]}
                  </span>
                  <ChevronDown
                    className={`w-3.5 h-3.5 text-zinc-400 transition-transform ${
                      openMenu === "account" ? "rotate-180" : ""
                    }`}
                  />
                </button>

                {openMenu === "account" && (
                  <div
                    role="menu"
                    className="absolute right-0 top-full mt-2 w-64 rounded-2xl border border-zinc-800 bg-[#121217]/95 backdrop-blur-xl p-2 shadow-2xl z-50 space-y-1.5"
                  >
                    <div className="px-2.5 py-2 rounded-xl bg-zinc-900/90 border border-zinc-800/80">
                      <div className="text-xs font-extrabold text-white truncate">
                        {displayName}
                      </div>
                      <div className="text-[11px] text-zinc-400 truncate">
                        {firebaseUser.email}
                      </div>
                    </div>

                    {/* Quick Toggles */}
                    <div className="grid grid-cols-2 gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          void updateProfile({
                            defaultMode: mode === "home" ? "gym" : "home",
                          })
                        }
                        className="flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-xl border border-zinc-800 bg-zinc-900/70 hover:border-zinc-600 text-xs font-bold transition"
                      >
                        {mode === "home" ? (
                          <>
                            <HomeIcon className="w-3.5 h-3.5 text-lime-400" />
                            <span>Home</span>
                          </>
                        ) : (
                          <>
                            <Building2 className="w-3.5 h-3.5 text-[#FF4D2D]" />
                            <span>Gym</span>
                          </>
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          setWeightUnit(weightUnit === "kg" ? "lbs" : "kg")
                        }
                        className="flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-xl border border-zinc-800 bg-zinc-900/70 hover:border-zinc-600 text-xs font-bold uppercase transition"
                      >
                        <span>Units: {weightUnit}</span>
                      </button>
                    </div>

                    <div className="border-t border-zinc-800/80 pt-1 space-y-0.5">
                      <Link
                        href="/setup"
                        onClick={closeMenu}
                        role="menuitem"
                        className="flex items-center gap-2.5 px-2.5 py-2 rounded-xl hover:bg-zinc-800/80 text-xs font-semibold text-zinc-200 transition"
                      >
                        <Sliders className="w-4 h-4 text-zinc-400" />
                        Profile &amp; Gear Setup
                      </Link>
                      <Link
                        href="/programs?tab=express"
                        onClick={closeMenu}
                        role="menuitem"
                        className="md:hidden flex items-center gap-2.5 px-2.5 py-2 rounded-xl hover:bg-zinc-800/80 text-xs font-semibold text-zinc-200 transition"
                      >
                        <Zap className="w-4 h-4 text-[#FF4D2D]" />
                        Quick Session
                      </Link>
                      <Link
                        href="/calendar"
                        onClick={closeMenu}
                        role="menuitem"
                        className="md:hidden flex items-center gap-2.5 px-2.5 py-2 rounded-xl hover:bg-zinc-800/80 text-xs font-semibold text-zinc-200 transition"
                      >
                        <Calendar className="w-4 h-4 text-amber-400" />
                        Schedule &amp; Plan
                      </Link>
                      <Link
                        href="/programs/builder"
                        onClick={closeMenu}
                        role="menuitem"
                        className="md:hidden flex items-center gap-2.5 px-2.5 py-2 rounded-xl hover:bg-zinc-800/80 text-xs font-semibold text-zinc-200 transition"
                      >
                        <Wrench className="w-4 h-4 text-sky-400" />
                        Split Builder
                      </Link>
                      <Link
                        href="/programs?tab=guide"
                        onClick={closeMenu}
                        role="menuitem"
                        className="flex items-center gap-2.5 px-2.5 py-2 rounded-xl hover:bg-zinc-800/80 text-xs font-semibold text-zinc-200 transition"
                      >
                        <BookOpen className="w-4 h-4 text-lime-400" />
                        Training Guide
                      </Link>
                      <button
                        type="button"
                        onClick={() => {
                          closeMenu();
                          window.dispatchEvent(new CustomEvent("8shift:open-pwa-guide"));
                        }}
                        role="menuitem"
                        className="md:hidden w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl hover:bg-zinc-800/80 text-xs font-semibold text-zinc-200 transition text-left"
                      >
                        <Smartphone className="w-4 h-4 text-[#FF4D2D]" />
                        Install App Guide
                      </button>
                      {isAdmin && (
                        <Link
                          href="/admin"
                          onClick={closeMenu}
                          role="menuitem"
                          className="flex items-center gap-2.5 px-2.5 py-2 rounded-xl hover:bg-zinc-800/80 text-xs font-semibold text-lime-300 transition"
                        >
                          <ShieldCheck className="w-4 h-4" />
                          Admin Console
                        </Link>
                      )}
                    </div>

                    <div className="border-t border-zinc-800/80 pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          closeMenu();
                          void logout();
                        }}
                        role="menuitem"
                        className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl hover:bg-rose-500/10 text-xs font-semibold text-rose-300 transition"
                      >
                        <LogOut className="w-4 h-4" />
                        Sign Out
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <button
                type="button"
                onClick={loginWithGoogle}
                disabled={!isFirebaseConfigured}
                className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#FF4D2D] hover:bg-[#ff6245] disabled:opacity-50 text-white text-xs font-bold transition"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Continue with Google</span>
                <span className="sm:hidden">Sign In</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-5xl w-full mx-auto px-4 py-5">
        {!isFirebaseConfigured && process.env.NODE_ENV !== "production" && (
          <div className="mb-4 rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-xs text-amber-200">
            Sign-in is currently unavailable in local preview mode.
          </div>
        )}

        {isSignedIn && guestSessionCount > 0 && isOnline && (
          <div className="mb-4 rounded-2xl border border-lime-400/40 bg-lime-400/10 p-3.5 flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs text-zinc-200">
              <span className="font-black text-lime-300">
                Save Guest Workout History:
              </span>{" "}
              You logged {guestSessionCount} guest workout
              {guestSessionCount > 1 ? "s" : ""} on this device. Claim{" "}
              {guestSessionCount > 1 ? "them" : "it"} into your cloud account?
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                disabled={claimingGuest}
                onClick={async () => {
                  setClaimingGuest(true);
                  try {
                    const count = await claimGuestSessions();
                    if (count > 0) setClaimedCountNotice(count);
                  } finally {
                    setClaimingGuest(false);
                  }
                }}
                className="px-3.5 py-1.5 rounded-xl bg-lime-400 hover:bg-lime-300 text-zinc-950 text-xs font-black disabled:opacity-50 transition"
              >
                {claimingGuest ? "Saving..." : "Save to Cloud"}
              </button>
              <button
                type="button"
                onClick={discardGuestSessions}
                className="px-3 py-1.5 rounded-xl border border-zinc-700 bg-zinc-900 hover:border-zinc-500 text-xs font-semibold text-zinc-300 transition"
              >
                Discard
              </button>
            </div>
          </div>
        )}

        {claimedCountNotice !== null && (
          <div className="mb-4 rounded-2xl border border-lime-400/40 bg-lime-400/10 px-4 py-2.5 flex items-center justify-between gap-3 text-xs">
            <span className="text-lime-200 font-semibold">
              Saved {claimedCountNotice} guest workout
              {claimedCountNotice > 1 ? "s" : ""} to your cloud history.{" "}
              <Link href="/progress" className="underline font-bold text-white">
                View Analytics →
              </Link>
            </span>
            <button
              type="button"
              onClick={() => setClaimedCountNotice(null)}
              className="text-zinc-400 hover:text-white font-bold"
            >
              Dismiss
            </button>
          </div>
        )}

        {banStatus?.banned || profile?.isBanned ? (
          <div className="rounded-2xl border border-rose-500/40 bg-rose-500/10 p-8 text-center space-y-3 my-6">
            <Ban className="w-10 h-10 text-rose-400 mx-auto" />
            <h2 className="text-xl font-black text-rose-200">Account Suspended</h2>
            <p className="text-xs text-rose-300/80 max-w-md mx-auto">
              {banStatus?.reason ||
                profile?.banReason ||
                "Your account has been suspended by an administrator."}
            </p>
            <button
              type="button"
              onClick={logout}
              className="px-4 py-2 rounded-xl bg-zinc-900 border border-rose-500/40 hover:bg-zinc-800 text-xs font-bold text-rose-200"
            >
              Sign Out
            </button>
          </div>
        ) : (
          children
        )}
      </main>

      {/* Mobile Bottom Navigation */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 z-40 border-t border-zinc-800 bg-[#0E0E12]/95 backdrop-blur-md">
        <div
          className="grid h-16 max-w-lg mx-auto"
          style={{
            gridTemplateColumns: `repeat(${mobileNavItems.length}, minmax(0, 1fr))`,
          }}
        >
          {mobileNavItems.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={closeMenu}
                className={`flex flex-col items-center justify-center gap-1 text-[11px] font-medium transition ${
                  active ? "text-[#FF4D2D]" : "text-zinc-400"
                }`}
              >
                <Icon className="w-5 h-5" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
