"use client";

import React, { useEffect } from "react";
import { useRouter } from "next/navigation";
import { Lock, ShieldAlert, Ban } from "lucide-react";
import { useApp } from "@/context/AppContext";

interface ProtectedRouteProps {
  children: React.ReactNode;
  requireAdmin?: boolean;
}

export function ProtectedRoute({
  children,
  requireAdmin = false,
}: ProtectedRouteProps) {
  const router = useRouter();
  const { firebaseUser, authLoading, profile, banStatus, loginWithGoogle, logout } =
    useApp();

  const isAdmin = Boolean(profile?.isAdmin || profile?.role === "admin");

  useEffect(() => {
    if (!authLoading && !firebaseUser) {
      router.replace("/?auth=required");
    }
  }, [authLoading, firebaseUser, router]);

  if (authLoading) {
    return (
      <div className="space-y-4 py-8">
        <div className="h-28 rounded-2xl bg-zinc-900 animate-pulse border border-zinc-800" />
        <div className="h-52 rounded-2xl bg-zinc-900 animate-pulse border border-zinc-800" />
      </div>
    );
  }

  if (!firebaseUser) {
    return (
      <div className="rounded-2xl border border-zinc-800 bg-[#131318] p-8 text-center space-y-3 my-6">
        <Lock className="w-10 h-10 text-[#FF4D2D] mx-auto" />
        <h2 className="text-xl font-black">Sign in required</h2>
        <p className="text-xs text-zinc-400">
          This page is protected. Sign in with Google for free to track your workouts.
        </p>
        <button
          onClick={loginWithGoogle}
          className="px-5 py-2.5 rounded-xl bg-[#FF4D2D] text-white text-xs font-bold"
        >
          Continue with Google
        </button>
      </div>
    );
  }

  if (banStatus?.banned || profile?.isBanned) {
    const reason = banStatus?.reason || profile?.banReason;
    return (
      <div className="rounded-2xl border border-rose-500/40 bg-rose-500/10 p-8 text-center space-y-3 my-6">
        <Ban className="w-10 h-10 text-rose-400 mx-auto" />
        <h2 className="text-lg font-black text-rose-200">Account Suspended</h2>
        <p className="text-xs text-rose-300/80 max-w-md mx-auto">
          {reason || "Your account has been suspended by an administrator."}
        </p>
        <button
          type="button"
          onClick={logout}
          className="px-4 py-2 rounded-xl bg-zinc-900 border border-rose-500/40 hover:bg-zinc-800 text-xs font-bold text-rose-200"
        >
          Sign Out
        </button>
      </div>
    );
  }

  if (requireAdmin && !isAdmin) {
    return (
      <div className="rounded-2xl border border-zinc-800 bg-[#131318] p-8 text-center space-y-2 my-6">
        <ShieldAlert className="w-10 h-10 text-amber-400 mx-auto" />
        <h2 className="text-lg font-black">Admin Access Required</h2>
        <p className="text-xs text-zinc-400">
          You do not have administrator permissions to view this page.
        </p>
      </div>
    );
  }

  return <>{children}</>;
}
