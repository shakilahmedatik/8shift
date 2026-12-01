"use client";

import React, { useEffect, useState } from "react";
import {
  ShieldCheck,
  Plus,
  Trash2,
  Save,
  Search,
  Image as ImageIcon,
  X,
  Users,
  BarChart3,
  Ban,
  RotateCcw,
  Eye,
  EyeOff,
  Crown,
} from "lucide-react";
import { useApp, ProgramDayDTO } from "@/context/AppContext";
import { MediaPreview } from "@/components/MediaPreview";
import { ProtectedRoute } from "@/components/ProtectedRoute";

interface AssetItem {
  _id: string;
  name: string;
  bodyPart: string;
  format: "gif" | "mp4" | "jpg" | "png";
  url: string;
  source: string;
}

interface AdminStats {
  totalUsers: number;
  activeUsers7d: number;
  bannedUsers: number;
  totalCompletedWorkouts: number;
  totalAssets: number;
}

interface AdminUserRow {
  uid: string;
  email: string;
  displayName: string;
  photoURL?: string;
  role: "user" | "admin";
  isBanned?: boolean;
  showOnLeaderboard?: boolean;
  defaultMode: "home" | "gym";
  completedWorkouts: number;
  createdAt?: string;
}

function AdminInner() {
  const { firebaseUser, profile, authFetch, programDays, refreshProgram } = useApp();
  const isAdmin = Boolean(profile?.isAdmin || profile?.role === "admin");

  const [tab, setTab] = useState<"overview" | "users" | "assets" | "program">(
    "overview"
  );

  // Overview stats
  const [stats, setStats] = useState<AdminStats | null>(null);

  // Users state
  const [users, setUsers] = useState<AdminUserRow[]>([]);
  const [userSearch, setUserSearch] = useState("");
  const [usersLoading, setUsersLoading] = useState(false);

  // Assets state
  const [assets, setAssets] = useState<AssetItem[]>([]);
  const [assetSearch, setAssetSearch] = useState("");
  const [newAsset, setNewAsset] = useState({
    name: "",
    bodyPart: "Chest",
    format: "mp4" as "gif" | "mp4" | "jpg" | "png",
    url: "",
  });
  const [adding, setAdding] = useState(false);

  // Program editor state
  const [editedDays, setEditedDays] = useState<ProgramDayDTO[] | null>(null);
  const draftDays = editedDays ?? programDays;
  const updateDraftDays = (updater: (prev: ProgramDayDTO[]) => ProgramDayDTO[]) => {
    setEditedDays((prev) => updater(prev ?? JSON.parse(JSON.stringify(programDays))));
  };
  const [savingProgram, setSavingProgram] = useState(false);
  const [pickerTarget, setPickerTarget] = useState<{
    dayIdx: number;
    exIdx: number;
    variant: "home" | "gym";
  } | null>(null);
  const [pickerQuery, setPickerQuery] = useState("");
  const [pickerResults, setPickerResults] = useState<AssetItem[]>([]);

  async function loadOverview() {
    const res = await authFetch("/api/admin/overview");
    if (res.ok) {
      const d = await res.json();
      setStats(d.stats || null);
    }
  }

  async function loadUsers(q = userSearch) {
    setUsersLoading(true);
    try {
      const params = new URLSearchParams();
      if (q.trim()) params.set("q", q.trim());
      const res = await authFetch(`/api/admin/users?${params.toString()}`);
      if (res.ok) {
        const d = await res.json();
        setUsers(d.users || []);
      }
    } finally {
      setUsersLoading(false);
    }
  }

  async function loadAssets(q = assetSearch) {
    const params = new URLSearchParams({ limit: "36" });
    if (q.trim()) params.set("q", q.trim());
    const res = await fetch(`/api/assets?${params.toString()}`);
    if (res.ok) {
      const d = await res.json();
      setAssets(d.assets || []);
    }
  }

  useEffect(() => {
    if (!isAdmin) return;
    let active = true;
    authFetch("/api/admin/overview")
      .then((res) => (res.ok ? res.json() : null))
      .then((d) => {
        if (active && d) setStats(d.stats || null);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [isAdmin, authFetch]);

  useEffect(() => {
    if (!isAdmin || tab !== "users") return;
    let active = true;
    const params = new URLSearchParams();
    if (userSearch.trim()) params.set("q", userSearch.trim());
    authFetch(`/api/admin/users?${params.toString()}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((d) => {
        if (active && d) setUsers(d.users || []);
      })
      .finally(() => {
        if (active) setUsersLoading(false);
      });
    return () => {
      active = false;
    };
  }, [isAdmin, tab, userSearch, authFetch]);

  useEffect(() => {
    if (!isAdmin || tab !== "assets") return;
    let active = true;
    const params = new URLSearchParams({ limit: "36" });
    if (assetSearch.trim()) params.set("q", assetSearch.trim());
    fetch(`/api/assets?${params.toString()}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((d) => {
        if (active && d) setAssets(d.assets || []);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [isAdmin, tab, assetSearch]);

  useEffect(() => {
    if (!pickerTarget) return;
    const params = new URLSearchParams({ limit: "24" });
    if (pickerQuery.trim()) params.set("q", pickerQuery.trim());
    fetch(`/api/assets?${params.toString()}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.assets) setPickerResults(d.assets);
      })
      .catch(() => {});
  }, [pickerTarget, pickerQuery]);

  async function updateUser(
    uid: string,
    patch: { role?: "user" | "admin"; isBanned?: boolean; showOnLeaderboard?: boolean }
  ) {
    const res = await authFetch(`/api/admin/users/${uid}`, {
      method: "PATCH",
      body: JSON.stringify(patch),
    });
    if (res.ok) {
      await loadUsers();
      await loadOverview();
    }
  }

  async function resetUserProgress(uid: string, email: string) {
    if (
      !window.confirm(
        `Reset all workout logs, measurements, and benchmarks for ${email}?`
      )
    ) {
      return;
    }
    const res = await authFetch(`/api/admin/users/${uid}?action=reset`, {
      method: "DELETE",
    });
    if (res.ok) {
      await loadUsers();
      await loadOverview();
    }
  }

  async function handleAddAsset(e: React.FormEvent) {
    e.preventDefault();
    if (!newAsset.name || !newAsset.url) return;
    setAdding(true);
    try {
      const res = await authFetch("/api/admin/assets", {
        method: "POST",
        body: JSON.stringify({ ...newAsset, source: "external" }),
      });
      if (res.ok) {
        setNewAsset({ name: "", bodyPart: "Chest", format: "mp4", url: "" });
        await loadAssets();
        await loadOverview();
      }
    } finally {
      setAdding(false);
    }
  }

  async function handleDeleteAsset(id: string) {
    await authFetch(`/api/admin/assets/${id}`, { method: "DELETE" });
    setAssets((prev) => prev.filter((a) => a._id !== id));
    await loadOverview();
  }

  async function handleSaveProgram() {
    setSavingProgram(true);
    try {
      const res = await authFetch("/api/admin/program", {
        method: "PATCH",
        body: JSON.stringify({ days: draftDays }),
      });
      if (res.ok) {
        await refreshProgram();
        setEditedDays(null);
      }
    } finally {
      setSavingProgram(false);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-black flex items-center gap-2">
          <ShieldCheck className="w-6 h-6 text-[#FF4D2D]" />
          Admin Dashboard
        </h1>

        <div className="flex flex-wrap rounded-xl border border-zinc-800 bg-[#131318] p-1 text-xs font-bold gap-1">
          {[
            { id: "overview", label: "Overview", icon: BarChart3 },
            { id: "users", label: "Users", icon: Users },
            { id: "assets", label: "Media Assets", icon: ImageIcon },
            { id: "program", label: "Program Mapper", icon: ShieldCheck },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                onClick={() => setTab(item.id as typeof tab)}
                className={`px-3 py-1.5 rounded-lg flex items-center gap-1.5 transition ${
                  tab === item.id ? "bg-[#FF4D2D] text-white" : "text-zinc-400"
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {item.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Overview Tab */}
      {tab === "overview" && (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          {[
            { label: "Total Users", value: stats?.totalUsers ?? "—" },
            { label: "Active (7d)", value: stats?.activeUsers7d ?? "—" },
            { label: "Workouts Logged", value: stats?.totalCompletedWorkouts ?? "—" },
            { label: "Media Assets", value: stats?.totalAssets ?? "—" },
            { label: "Suspended", value: stats?.bannedUsers ?? "—" },
          ].map((c) => (
            <div
              key={c.label}
              className="rounded-2xl border border-zinc-800 bg-[#131318] p-4"
            >
              <div className="text-[11px] text-zinc-400 font-semibold">
                {c.label}
              </div>
              <div className="mt-1 text-2xl font-black text-white">{c.value}</div>
            </div>
          ))}
        </div>
      )}

      {/* Users Tab */}
      {tab === "users" && (
        <div className="space-y-4">
          <div className="relative">
            <Search className="w-4 h-4 text-zinc-500 absolute left-3 top-2.5" />
            <input
              type="text"
              value={userSearch}
              onChange={(e) => setUserSearch(e.target.value)}
              placeholder="Search users by name or email..."
              className="w-full pl-9 pr-3 py-2 rounded-xl bg-[#131318] border border-zinc-800 text-xs"
            />
          </div>

          {usersLoading ? (
            <div className="h-32 rounded-2xl bg-zinc-900 animate-pulse border border-zinc-800" />
          ) : (
            <div className="space-y-2.5">
              {users.map((u) => {
                const isSelf = firebaseUser?.uid === u.uid;
                return (
                  <div
                    key={u.uid}
                    className={`rounded-2xl border p-3.5 flex flex-wrap items-center justify-between gap-3 ${
                      u.isBanned
                        ? "border-rose-500/40 bg-rose-500/5"
                        : "border-zinc-800 bg-[#131318]"
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      {u.photoURL ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={u.photoURL}
                          alt={u.displayName}
                          className="w-9 h-9 rounded-full border border-zinc-700"
                        />
                      ) : (
                        <div className="w-9 h-9 rounded-full bg-zinc-800 flex items-center justify-center text-xs font-black">
                          {(u.displayName || u.email)[0]?.toUpperCase()}
                        </div>
                      )}
                      <div className="min-w-0">
                        <div className="text-sm font-bold flex items-center gap-1.5 flex-wrap">
                          <span className="truncate">{u.displayName}</span>
                          {u.role === "admin" && (
                            <span className="px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 text-[10px] font-black">
                              ADMIN
                            </span>
                          )}
                          {u.isBanned && (
                            <span className="px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-300 text-[10px] font-black">
                              BANNED
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-zinc-400 truncate">
                          {u.email} · {u.completedWorkouts}/32 workouts ·{" "}
                          {u.defaultMode.toUpperCase()}
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      {!isSelf && (
                        <>
                          <button
                            onClick={() =>
                              updateUser(u.uid, {
                                role: u.role === "admin" ? "user" : "admin",
                              })
                            }
                            className="px-2.5 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-[11px] font-bold flex items-center gap-1"
                            title="Toggle Admin Role"
                          >
                            <Crown className="w-3 h-3 text-amber-400" />
                            {u.role === "admin" ? "Demote" : "Make Admin"}
                          </button>

                          <button
                            onClick={() =>
                              updateUser(u.uid, { isBanned: !u.isBanned })
                            }
                            className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold flex items-center gap-1 ${
                              u.isBanned
                                ? "bg-lime-500/20 text-lime-300"
                                : "bg-rose-500/20 text-rose-300"
                            }`}
                          >
                            <Ban className="w-3 h-3" />
                            {u.isBanned ? "Unban" : "Ban"}
                          </button>
                        </>
                      )}

                      <button
                        onClick={() =>
                          updateUser(u.uid, {
                            showOnLeaderboard: u.showOnLeaderboard === false,
                          })
                        }
                        className="px-2.5 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-[11px] font-bold flex items-center gap-1"
                        title="Toggle Leaderboard Visibility"
                      >
                        {u.showOnLeaderboard === false ? (
                          <>
                            <EyeOff className="w-3 h-3 text-zinc-400" />
                            Hidden
                          </>
                        ) : (
                          <>
                            <Eye className="w-3 h-3 text-lime-400" />
                            Listed
                          </>
                        )}
                      </button>

                      <button
                        onClick={() => resetUserProgress(u.uid, u.email)}
                        className="px-2.5 py-1.5 rounded-lg bg-zinc-800 hover:bg-rose-900/60 text-zinc-300 hover:text-rose-200 text-[11px] font-bold flex items-center gap-1"
                        title="Reset user workout progress"
                      >
                        <RotateCcw className="w-3 h-3" />
                        Reset
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Assets Tab */}
      {tab === "assets" && (
        <div className="space-y-5">
          <form
            onSubmit={handleAddAsset}
            className="rounded-2xl border border-zinc-800 bg-[#131318] p-4 space-y-3"
          >
            <h2 className="font-bold text-sm">
              Add External / Cloudinary Asset (GIF or MP4)
            </h2>
            <div className="grid sm:grid-cols-4 gap-2">
              <input
                type="text"
                required
                placeholder="Exercise Name"
                value={newAsset.name}
                onChange={(e) => setNewAsset((p) => ({ ...p, name: e.target.value }))}
                className="rounded-xl bg-zinc-900 border border-zinc-800 px-3 py-2 text-xs"
              />
              <select
                value={newAsset.bodyPart}
                onChange={(e) =>
                  setNewAsset((p) => ({ ...p, bodyPart: e.target.value }))
                }
                className="rounded-xl bg-zinc-900 border border-zinc-800 px-3 py-2 text-xs font-bold"
              >
                {["Chest", "Back", "Shoulders", "Arms", "Legs", "Abs", "Uncertain"].map(
                  (bp) => (
                    <option key={bp} value={bp}>
                      {bp}
                    </option>
                  )
                )}
              </select>
              <select
                value={newAsset.format}
                onChange={(e) =>
                  setNewAsset((p) => ({
                    ...p,
                    format: e.target.value as "gif" | "mp4" | "jpg" | "png",
                  }))
                }
                className="rounded-xl bg-zinc-900 border border-zinc-800 px-3 py-2 text-xs font-bold"
              >
                <option value="mp4">MP4 Video</option>
                <option value="gif">GIF Image</option>
                <option value="jpg">JPG Image</option>
                <option value="png">PNG Image</option>
              </select>
              <input
                type="url"
                required
                placeholder="https://res.cloudinary.com/..."
                value={newAsset.url}
                onChange={(e) => setNewAsset((p) => ({ ...p, url: e.target.value }))}
                className="rounded-xl bg-zinc-900 border border-zinc-800 px-3 py-2 text-xs"
              />
            </div>
            <button
              type="submit"
              disabled={adding}
              className="px-4 py-2 rounded-xl bg-[#FF4D2D] text-white text-xs font-bold flex items-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5" />
              {adding ? "Adding..." : "Add Asset"}
            </button>
          </form>

          <div className="space-y-3">
            <div className="relative">
              <Search className="w-4 h-4 text-zinc-500 absolute left-3 top-2.5" />
              <input
                type="text"
                value={assetSearch}
                onChange={(e) => setAssetSearch(e.target.value)}
                placeholder="Filter assets by name..."
                className="w-full pl-9 pr-3 py-2 rounded-xl bg-[#131318] border border-zinc-800 text-xs"
              />
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
              {assets.map((a) => (
                <div
                  key={a._id}
                  className="rounded-2xl border border-zinc-800 bg-[#131318] p-2.5 space-y-2"
                >
                  <MediaPreview url={a.url} alt={a.name} className="w-full h-28" />
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-xs font-bold truncate">{a.name}</div>
                      <div className="text-[10px] text-zinc-400">
                        {a.bodyPart} · {a.format.toUpperCase()} · {a.source}
                      </div>
                    </div>
                    <button
                      onClick={() => handleDeleteAsset(a._id)}
                      className="text-zinc-500 hover:text-rose-400 p-1"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Program Mapper Tab */}
      {tab === "program" && (
        <div className="space-y-4">
          <div className="flex justify-end">
            <button
              onClick={handleSaveProgram}
              disabled={savingProgram}
              className="px-4 py-2 rounded-xl bg-[#FF4D2D] text-white text-xs font-bold flex items-center gap-1.5"
            >
              <Save className="w-3.5 h-3.5" />
              {savingProgram ? "Saving..." : "Save Program Changes"}
            </button>
          </div>

          {draftDays.map((day, dayIdx) => (
            <div
              key={day.dayId}
              className="rounded-2xl border border-zinc-800 bg-[#131318] p-4 space-y-3"
            >
              <h3 className="font-black text-sm text-[#FF4D2D]">
                {day.code} — {day.title}
              </h3>

              <div className="space-y-2.5">
                {day.exercises.map((ex, exIdx) => (
                  <div
                    key={ex.exerciseId}
                    className="grid sm:grid-cols-2 gap-3 rounded-xl bg-zinc-900/70 border border-zinc-800 p-3"
                  >
                    <div className="space-y-1.5">
                      <div className="text-[10px] font-bold uppercase text-lime-400">
                        #{ex.order} Home Exercise
                      </div>
                      <input
                        type="text"
                        value={ex.homeName}
                        onChange={(e) => {
                          const val = e.target.value;
                          updateDraftDays((prev) =>
                            prev.map((d, di) =>
                              di !== dayIdx
                                ? d
                                : {
                                    ...d,
                                    exercises: d.exercises.map((x, xi) =>
                                      xi !== exIdx ? x : { ...x, homeName: val }
                                    ),
                                  }
                            )
                          );
                        }}
                        className="w-full rounded-lg bg-zinc-950 border border-zinc-800 px-2.5 py-1.5 text-xs font-semibold"
                      />
                      <div className="flex items-center gap-2">
                        <MediaPreview
                          url={ex.homeAssetUrl}
                          alt={ex.homeName}
                          className="w-16 h-12 shrink-0"
                        />
                        <button
                          onClick={() => {
                            setPickerQuery(ex.homeName);
                            setPickerTarget({ dayIdx, exIdx, variant: "home" });
                          }}
                          className="px-2.5 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-[11px] font-bold flex items-center gap-1"
                        >
                          <ImageIcon className="w-3 h-3" />
                          Map GIF/MP4
                        </button>
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <div className="text-[10px] font-bold uppercase text-[#FF4D2D]">
                        #{ex.order} Gym Swap
                      </div>
                      <input
                        type="text"
                        value={ex.gymName}
                        onChange={(e) => {
                          const val = e.target.value;
                          updateDraftDays((prev) =>
                            prev.map((d, di) =>
                              di !== dayIdx
                                ? d
                                : {
                                    ...d,
                                    exercises: d.exercises.map((x, xi) =>
                                      xi !== exIdx ? x : { ...x, gymName: val }
                                    ),
                                  }
                            )
                          );
                        }}
                        className="w-full rounded-lg bg-zinc-950 border border-zinc-800 px-2.5 py-1.5 text-xs font-semibold"
                      />
                      <div className="flex items-center gap-2">
                        <MediaPreview
                          url={ex.gymAssetUrl}
                          alt={ex.gymName}
                          className="w-16 h-12 shrink-0"
                        />
                        <button
                          onClick={() => {
                            setPickerQuery(ex.gymName);
                            setPickerTarget({ dayIdx, exIdx, variant: "gym" });
                          }}
                          className="px-2.5 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-[11px] font-bold flex items-center gap-1"
                        >
                          <ImageIcon className="w-3 h-3" />
                          Map GIF/MP4
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {pickerTarget && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-lg rounded-2xl border border-zinc-800 bg-[#131318] p-4 max-h-[80vh] flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-sm">Select Media Asset</h3>
              <button
                onClick={() => setPickerTarget(null)}
                className="p-1 rounded-lg hover:bg-zinc-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <input
              type="text"
              value={pickerQuery}
              onChange={(e) => setPickerQuery(e.target.value)}
              placeholder="Search GIF/MP4..."
              className="w-full px-3 py-2 rounded-xl bg-zinc-900 border border-zinc-800 text-xs"
            />
            <div className="overflow-y-auto grid grid-cols-2 gap-2.5">
              {pickerResults.map((a) => (
                <button
                  key={a._id}
                  onClick={() => {
                    updateDraftDays((prev) =>
                      prev.map((d, di) =>
                        di !== pickerTarget.dayIdx
                          ? d
                          : {
                              ...d,
                              exercises: d.exercises.map((x, xi) => {
                                if (xi !== pickerTarget.exIdx) return x;
                                if (pickerTarget.variant === "home") {
                                  return {
                                    ...x,
                                    homeAssetId: a._id,
                                    homeAssetUrl: a.url,
                                  };
                                }
                                return {
                                  ...x,
                                  gymAssetId: a._id,
                                  gymAssetUrl: a.url,
                                };
                              }),
                            }
                      )
                    );
                    setPickerTarget(null);
                  }}
                  className="text-left rounded-xl border border-zinc-800 bg-zinc-900 p-2 space-y-1.5 hover:border-[#FF4D2D]"
                >
                  <MediaPreview url={a.url} alt={a.name} className="w-full h-24" />
                  <div className="text-xs font-bold line-clamp-1">{a.name}</div>
                  <div className="text-[10px] text-zinc-400">
                    {a.bodyPart} · {a.format.toUpperCase()}
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function AdminPage() {
  return (
    <ProtectedRoute requireAdmin>
      <AdminInner />
    </ProtectedRoute>
  );
}
