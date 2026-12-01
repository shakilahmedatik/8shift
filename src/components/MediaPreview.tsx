"use client";

import React from "react";
import { Dumbbell } from "lucide-react";

interface MediaPreviewProps {
  url?: string;
  alt: string;
  className?: string;
}

export function MediaPreview({ url, alt, className = "" }: MediaPreviewProps) {
  if (!url) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-zinc-900 border border-zinc-800 rounded-xl text-zinc-500 ${className}`}
      >
        <Dumbbell className="w-7 h-7 mb-1 opacity-50" />
        <span className="text-[11px]">No media mapped</span>
      </div>
    );
  }

  const isMp4 = url.toLowerCase().includes(".mp4");

  if (isMp4) {
    return (
      <video
        src={url}
        autoPlay
        loop
        muted
        playsInline
        className={`object-cover rounded-xl bg-zinc-950 ${className}`}
      />
    );
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={url}
      alt={alt}
      loading="lazy"
      className={`object-cover rounded-xl bg-zinc-950 ${className}`}
    />
  );
}
