"use client";

import React from "react";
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
} from "lucide-react";
import { useApp } from "@/context/AppContext";
import { useHydrated } from "@/lib/use-hydrated";

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const hydrated = useHydrated();
  const {
    firebaseUser,
    authLoading,
    isFirebaseConfigured,
    profile,
    weightUnit,
    setWeightUnit,
    isOnline,
    pendingSyncCount,
    syncOfflineSessions,
    loginWithGoogle,
    logout,
    updateProfile,
  } = useApp();

  const isAdmin = Boolean(profile?.isAdmin || profile?.role === "admin");
  const mode = profile?.defaultMode || "home";

  const navItems = [
    { href: "/", label: "Today", icon: Dumbbell },
    { href: "/programs", label: "Tracks", icon: Layers },
    ...(firebaseUser ? [{ href: "/calendar", label: "Plan", icon: Calendar }] : []),
    { href: "/progress", label: "Progress", icon: TrendingUp },
    { href: "/library", label: "Library", icon: Library },
    { href: "/leaderboard", label: "Ranks", icon: Trophy },
    ...(isAdmin ? [{ href: "/admin", label: "Admin", icon: ShieldCheck }] : []),
  ];

  return (
    <div className="min-h-screen bg-[#0A0A0C] text-zinc-100 flex flex-col pb-20 md:pb-0">
      {/* Top Header */}
      <header className="sticky top-0 z-40 border-b border-zinc-800/80 bg-[#0A0A0C]/90 backdrop-blur-md">
        <div className="max-w-5xl mx-auto px-4 h-14 flex items-center justify-between gap-2">
          <Link href="/" className="flex items-center gap-2 shrink-0">
            <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-[#FF4D2D] text-xs font-black text-white">
              8S
            </span>
            <span className="font-extrabold tracking-tight text-base">
              8<span className="text-[#FF4D2D]">Shift</span>
            </span>
          </Link>

          {/* Desktop Nav */}
          <nav className="hidden md:flex items-center gap-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium transition ${
                    active
                      ? "bg-zinc-800 text-white"
                      : "text-zinc-400 hover:text-zinc-100 hover:bg-zinc-900"
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  {item.label}
                </Link>
              );
            })}
          </nav>

          {/* Right Controls: Offline/Sync + Unit + Home/Gym + Auth */}
          <div className="flex items-center gap-1.5">
            {!isOnline && (
              <span
                className="flex items-center gap-1 px-2 py-1 rounded-full text-[11px] font-bold bg-amber-500/15 text-amber-300 border border-amber-500/30"
                title="Offline mode — drafts & completed workouts save locally"
              >
                <WifiOff className="w-3 h-3" />
                <span className="hidden sm:inline">Offline</span>
              </span>
            )}

            {firebaseUser && pendingSyncCount > 0 && isOnline && (
              <button
                onClick={() => void syncOfflineSessions()}
                className="flex items-center gap-1 px-2 py-1 rounded-full text-[11px] font-bold bg-sky-500/15 text-sky-300 border border-sky-500/30"
                title="Sync offline workouts to cloud"
              >
                <RefreshCw className="w-3 h-3" />
                <span>Sync {pendingSyncCount}</span>
              </button>
            )}

            <Link
              href="/generate"
              className="flex items-center gap-1 px-2.5 py-1 rounded-full border border-[#FF4D2D]/40 bg-[#FF4D2D]/15 text-[#FF4D2D] hover:bg-[#FF4D2D]/25 text-[11px] font-bold transition"
              title="On-Demand & Express Workout Generator"
            >
              <Zap className="w-3 h-3" />
              <span className="hidden sm:inline">Express</span>
            </Link>

            <Link
              href="/blueprint"
              className="p-1.5 rounded-full border border-zinc-700 bg-zinc-900 text-zinc-300 hover:border-zinc-500 transition"
              title="8Shift & TRANSFORM8 Blueprint Hub"
            >
              <BookOpen className="w-3.5 h-3.5" />
            </Link>

            <Link
              href="/setup"
              className="p-1.5 rounded-full border border-zinc-700 bg-zinc-900 text-zinc-300 hover:border-zinc-500 transition"
              title="Athlete Profile & Training Setup"
            >
              <Sliders className="w-3.5 h-3.5" />
            </Link>

            <button
              onClick={() => setWeightUnit(weightUnit === "kg" ? "lbs" : "kg")}
              className="px-2 py-1 rounded-full text-xs font-bold border border-zinc-700 bg-zinc-900 text-zinc-200 hover:border-zinc-500 transition uppercase"
              title="Switch weight units (kg / lbs)"
            >
              {weightUnit}
            </button>

            {firebaseUser && (
              <button
                onClick={() =>
                  updateProfile({ defaultMode: mode === "home" ? "gym" : "home" })
                }
                className="flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold border border-zinc-700 bg-zinc-900 hover:border-zinc-500 transition"
                title="Toggle Home / Gym mode"
              >
                {mode === "home" ? (
                  <>
                    <HomeIcon className="w-3.5 h-3.5 text-lime-400" />
                    <span className="hidden sm:inline">Home</span>
                  </>
                ) : (
                  <>
                    <Building2 className="w-3.5 h-3.5 text-[#FF4D2D]" />
                    <span className="hidden sm:inline">Gym</span>
                  </>
                )}
              </button>
            )}

            {!hydrated || authLoading ? (
              <div className="w-8 h-8 rounded-full bg-zinc-800 animate-pulse" />
            ) : firebaseUser ? (
              <button
                onClick={logout}
                className="flex items-center gap-1.5 pl-1 pr-2.5 py-1 rounded-full border border-zinc-800 bg-zinc-900 hover:bg-zinc-800 text-xs text-zinc-300 transition"
                title="Sign Out"
              >
                {firebaseUser.photoURL ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={firebaseUser.photoURL}
                    alt={firebaseUser.displayName || "User"}
                    className="w-6 h-6 rounded-full"
                  />
                ) : (
                  <span className="w-6 h-6 rounded-full bg-[#FF4D2D] flex items-center justify-center text-[10px] font-bold text-white">
                    {(firebaseUser.email || "U")[0].toUpperCase()}
                  </span>
                )}
                <LogOut className="w-3.5 h-3.5 text-zinc-400" />
              </button>
            ) : (
              <button
                onClick={loginWithGoogle}
                disabled={!isFirebaseConfigured}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#FF4D2D] hover:bg-[#ff6245] disabled:opacity-50 text-white text-xs font-bold transition"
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
        {!isFirebaseConfigured && (
          <div className="mb-4 rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-xs text-amber-200">
            Firebase is not configured yet. Add{" "}
            <code className="font-mono text-amber-100">NEXT_PUBLIC_FIREBASE_*</code>{" "}
            variables to <code className="font-mono">.env.local</code> to enable Google
            Sign-In and cloud syncing.
          </div>
        )}
        {children}
      </main>

      {/* Mobile Bottom Navigation */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 z-40 border-t border-zinc-800 bg-[#0E0E12]/95 backdrop-blur-md">
        <div
          className="grid h-16 max-w-lg mx-auto"
          style={{ gridTemplateColumns: `repeat(${navItems.length}, minmax(0, 1fr))` }}
        >
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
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
