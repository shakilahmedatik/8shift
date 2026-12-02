"use client";

import React, { useEffect } from "react";
import { useRouter } from "next/navigation";

export default function BlueprintRedirectPage() {
  const router = useRouter();

  useEffect(() => {
    router.replace("/programs?tab=guide");
  }, [router]);

  return (
    <div className="py-12 text-center text-zinc-400 text-sm">
      Opening Training Guide...
    </div>
  );
}
