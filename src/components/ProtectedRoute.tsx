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
  const { firebaseUser, authLoading, profile, lang, t, loginWithGoogle } = useApp();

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
        <h2 className="text-xl font-black">
          {lang === "en" ? "Sign in required" : "সাইন ইন প্রয়োজন"}
        </h2>
        <p className="text-xs text-zinc-400">
          {lang === "en"
            ? "This page is protected. Sign in with Google for free to track your workouts."
            : "এই পেজটি সুরক্ষিত। ফ্রি-তে ওয়ার্কআউট ট্র্যাক করতে Google দিয়ে সাইন ইন করুন।"}
        </p>
        <button
          onClick={loginWithGoogle}
          className="px-5 py-2.5 rounded-xl bg-[#FF4D2D] text-white text-xs font-bold"
        >
          {t("signInGoogle")}
        </button>
      </div>
    );
  }

  if (profile?.isBanned) {
    return (
      <div className="rounded-2xl border border-rose-500/40 bg-rose-500/10 p-8 text-center space-y-2 my-6">
        <Ban className="w-10 h-10 text-rose-400 mx-auto" />
        <h2 className="text-lg font-black text-rose-200">
          {lang === "en" ? "Account Suspended" : "অ্যাকাউন্ট স্থগিত করা হয়েছে"}
        </h2>
        <p className="text-xs text-rose-300/80">
          {lang === "en"
            ? "Your account has been suspended by an administrator."
            : "অ্যাডমিন দ্বারা আপনার অ্যাকাউন্টটি স্থগিত করা হয়েছে।"}
        </p>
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
