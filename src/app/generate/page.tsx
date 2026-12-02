"use client";

import React, { Suspense, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";

function GenerateRedirectInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const goal = searchParams.get("goal");
  const minutes = searchParams.get("minutes");

  useEffect(() => {
    const params = new URLSearchParams({ tab: "express" });
    if (goal) params.set("goal", goal);
    if (minutes) params.set("minutes", minutes);
    router.replace(`/programs?${params.toString()}`);
  }, [router, goal, minutes]);

  return (
    <div className="py-12 text-center text-zinc-400 text-sm">
      Opening Quick Session Builder...
    </div>
  );
}

export default function GenerateWorkoutRedirectPage() {
  return (
    <Suspense
      fallback={
        <div className="py-12 text-center text-zinc-400 text-sm">
          Opening Quick Session Builder...
        </div>
      }
    >
      <GenerateRedirectInner />
    </Suspense>
  );
}
