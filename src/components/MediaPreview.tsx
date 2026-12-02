"use client";

import React, { useState } from "react";
import { Dumbbell, Play } from "lucide-react";
import {
  getMediaPosterUrl,
  getOptimizedMediaUrl,
  isGifUrl,
  isVideoUrl,
} from "@/lib/media";

interface MediaPreviewProps {
  url?: string;
  alt: string;
  className?: string;
  mode?: "auto" | "poster-hover";
}

export function MediaPreview({
  url,
  alt,
  className = "",
  mode = "auto",
}: MediaPreviewProps) {
  const [hovered, setHovered] = useState(false);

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

  const isMp4 = isVideoUrl(url);
  const isGif = isGifUrl(url);
  const isAnimated = isMp4 || isGif;
  const posterUrl = getMediaPosterUrl(url, 480);
  const optimizedUrl = getOptimizedMediaUrl(url, mode === "poster-hover" ? 480 : 720);
  const frameBg = isGif ? "bg-white" : "bg-zinc-950";

  if (mode === "poster-hover" && isAnimated && posterUrl && !hovered) {
    return (
      <div
        onMouseEnter={() => setHovered(true)}
        onFocus={() => setHovered(true)}
        className={`relative overflow-hidden rounded-xl border border-zinc-800/80 ${frameBg} ${className}`}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={posterUrl}
          alt={alt}
          loading="lazy"
          className="w-full h-full object-contain"
        />
        <span className="absolute bottom-1.5 left-1.5 px-1.5 py-0.5 rounded-md bg-black/75 text-zinc-200 text-[9px] font-bold flex items-center gap-0.5">
          <Play className="w-2.5 h-2.5 fill-current" />
          {isMp4 ? "MP4" : "GIF"}
        </span>
      </div>
    );
  }

  if (isMp4) {
    return (
      <video
        src={optimizedUrl}
        poster={posterUrl}
        autoPlay
        loop
        muted
        playsInline
        preload="metadata"
        onMouseLeave={() => mode === "poster-hover" && setHovered(false)}
        className={`object-contain rounded-xl border border-zinc-800/80 bg-zinc-950 ${className}`}
      />
    );
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={optimizedUrl}
      alt={alt}
      loading="lazy"
      onMouseLeave={() => mode === "poster-hover" && setHovered(false)}
      className={`object-contain rounded-xl border border-zinc-800/80 ${frameBg} ${className}`}
    />
  );
}
