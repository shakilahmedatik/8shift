"use client";

import React, { useEffect, useState } from "react";
import { Search, Library as LibraryIcon, Maximize2 } from "lucide-react";
import { useApp } from "@/context/AppContext";
import { MediaPreview } from "@/components/MediaPreview";
import { ExerciseModal } from "@/components/ExerciseModal";

interface AssetItem {
  _id: string;
  name: string;
  bodyPart: string;
  format: "gif" | "mp4";
  url: string;
}

const BODY_PARTS = [
  "All",
  "Chest",
  "Back",
  "Shoulders",
  "Arms",
  "Legs",
  "Abs",
  "Uncertain",
];

export default function LibraryPage() {
  const { t, lang } = useApp();
  const [q, setQ] = useState("");
  const [bodyPart, setBodyPart] = useState("All");
  const [format, setFormat] = useState("all");
  const [page, setPage] = useState(1);
  const [assets, setAssets] = useState<AssetItem[]>([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [selectedAsset, setSelectedAsset] = useState<AssetItem | null>(null);

  useEffect(() => {
    setLoading(true);
    const params = new URLSearchParams({
      page: String(page),
      limit: "24",
    });
    if (q.trim()) params.set("q", q.trim());
    if (bodyPart !== "All") params.set("bodyPart", bodyPart);
    if (format !== "all") params.set("format", format);

    fetch(`/api/assets?${params.toString()}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d) {
          setAssets(d.assets || []);
          setTotal(d.total || 0);
          setTotalPages(d.totalPages || 1);
        }
      })
      .finally(() => setLoading(false));
  }, [q, bodyPart, format, page]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl font-black tracking-tight flex items-center gap-2">
          <LibraryIcon className="w-6 h-6 text-[#FF4D2D]" />
          {lang === "en" ? "Exercise Media Library" : "এক্সারসাইজ মিডিয়া লাইব্রেরি"}
        </h1>
        <span className="text-xs text-zinc-400 font-semibold">
          {total} {lang === "en" ? "assets" : "টি অ্যাসেট"}
        </span>
      </div>

      {/* Filters */}
      <div className="space-y-3">
        <div className="flex gap-2">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-zinc-500 absolute left-3 top-3" />
            <input
              type="text"
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                setPage(1);
              }}
              placeholder={t("searchLibrary")}
              className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-[#131318] border border-zinc-800 text-xs text-white"
            />
          </div>
          <select
            value={format}
            onChange={(e) => {
              setFormat(e.target.value);
              setPage(1);
            }}
            className="rounded-xl bg-[#131318] border border-zinc-800 px-3 py-2 text-xs font-bold"
          >
            <option value="all">GIF + MP4</option>
            <option value="gif">GIF Only</option>
            <option value="mp4">MP4 Only</option>
          </select>
        </div>

        <div className="flex gap-1.5 overflow-x-auto pb-1">
          {BODY_PARTS.map((bp) => (
            <button
              key={bp}
              onClick={() => {
                setBodyPart(bp);
                setPage(1);
              }}
              className={`px-3 py-1.5 rounded-full text-xs font-bold whitespace-nowrap border transition ${
                bodyPart === bp
                  ? "bg-[#FF4D2D] border-[#FF4D2D] text-white"
                  : "bg-[#131318] border-zinc-800 text-zinc-400 hover:text-white"
              }`}
            >
              {bp}
            </button>
          ))}
        </div>
      </div>

      {/* Grid */}
      {loading ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
          {Array.from({ length: 8 }).map((_, i) => (
            <div
              key={i}
              className="h-44 rounded-2xl bg-zinc-900 animate-pulse border border-zinc-800"
            />
          ))}
        </div>
      ) : assets.length === 0 ? (
        <div className="rounded-2xl border border-zinc-800 bg-[#131318] p-8 text-center text-xs text-zinc-400">
          {lang === "en"
            ? "No media assets found. Run `npm run upload:cloudinary` in `web/` or add external Cloudinary URLs in Admin."
            : "কোনো মিডিয়া অ্যাসেট পাওয়া যায়নি।"}
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
          {assets.map((a) => (
            <button
              key={a._id}
              type="button"
              onClick={() => setSelectedAsset(a)}
              className="group text-left rounded-2xl border border-zinc-800 bg-[#131318] hover:border-[#FF4D2D] p-2.5 space-y-2 transition relative"
            >
              <div className="relative">
                <MediaPreview url={a.url} alt={a.name} className="w-full h-36" />
                <span className="absolute top-2 right-2 p-1.5 rounded-lg bg-black/70 text-white opacity-80 group-hover:opacity-100">
                  <Maximize2 className="w-3.5 h-3.5" />
                </span>
              </div>
              <div>
                <div className="text-xs font-bold line-clamp-1">{a.name}</div>
                <div className="text-[10px] text-zinc-400 flex items-center justify-between mt-0.5">
                  <span>{a.bodyPart}</span>
                  <span className="uppercase font-bold text-[#FF4D2D]">
                    {a.format}
                  </span>
                </div>
              </div>
            </button>
          ))}
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-3 pt-2">
          <button
            disabled={page <= 1}
            onClick={() => setPage((p) => p - 1)}
            className="px-3.5 py-1.5 rounded-xl bg-zinc-900 border border-zinc-800 text-xs font-bold disabled:opacity-40"
          >
            Prev
          </button>
          <span className="text-xs text-zinc-400">
            {page} / {totalPages}
          </span>
          <button
            disabled={page >= totalPages}
            onClick={() => setPage((p) => p + 1)}
            className="px-3.5 py-1.5 rounded-xl bg-zinc-900 border border-zinc-800 text-xs font-bold disabled:opacity-40"
          >
            Next
          </button>
        </div>
      )}

      <ExerciseModal
        open={Boolean(selectedAsset)}
        onClose={() => setSelectedAsset(null)}
        name={selectedAsset?.name || ""}
        url={selectedAsset?.url}
        bodyPart={selectedAsset?.bodyPart}
        format={selectedAsset?.format}
      />
    </div>
  );
}
