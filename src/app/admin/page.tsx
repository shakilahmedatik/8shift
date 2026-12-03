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
  Activity,
  AlertTriangle,
  ShieldAlert,
  Clock,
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
  flaggedUsers?: number;
  totalCompletedWorkouts: number;
  totalAssets: number;
  securityEvents24h?: number;
}

interface ActivityEventDTO {
  _id: string;
  uid?: string;
  email?: string;
  ip?: string;
  category: string;
  action: string;
  severity: "info" | "warn" | "high";
  summary: string;
  createdAt: string;
}

interface AdminUserRow {
  uid: string;
  email: string;
  displayName: string;
  photoURL?: string;
  role: "user" | "admin";
  isBanned?: boolean;
  banReason?: string;
  bannedAt?: string;
  showOnLeaderboard?: boolean;
  defaultMode: "home" | "gym";
  completedWorkouts: number;
  habitCount?: number;
  measurementCount?: number;
  customProgramCount?: number;
  suspiciousFlagCount?: number;
  cooldownUntil?: string;
  lastActiveAt?: string;
  createdAt?: string;
}

interface UserActivityDetail {
  user: AdminUserRow;
  counts: {
    completedWorkouts: number;
    totalWorkouts: number;
    habits: number;
    measurements: number;
    benchmarks: number;
    customPrograms: number;
  };
  recentSessions: {
    _id: string;
    programKey: string;
    cycleNumber: number;
    week: number;
    dayId: string;
    mode: string;
    sessionDate: string;
    durationMinutes?: number;
    sessionRpe?: number;
    completed: boolean;
  }[];
  recentEvents: ActivityEventDTO[];
  isEmailBlocked: boolean;
}

function formatRelativeTime(iso: string | undefined, nowMs: number): string {
  if (!iso) return "—";
  const ms = new Date(iso).getTime();
  if (Number.isNaN(ms)) return "—";
  if (!nowMs) return iso.slice(0, 10);
  const diffMin = Math.floor((nowMs - ms) / 60_000);
  if (diffMin < 1) return "Just now";
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 30) return `${diffDay}d ago`;
  return iso.slice(0, 10);
}

function AdminInner() {
  const { firebaseUser, profile, authFetch, programDays, refreshProgram } = useApp();
  const isAdmin = Boolean(profile?.isAdmin || profile?.role === "admin");

  const [tab, setTab] = useState<"overview" | "users" | "assets" | "program">(
    "overview"
  );

  // Overview stats & feed
  const [nowMs, setNowMs] = useState(0);
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [recentEvents, setRecentEvents] = useState<ActivityEventDTO[]>([]);
  const [eventsOnlyAlerts, setEventsOnlyAlerts] = useState(false);

  useEffect(() => {
    const id = setTimeout(() => setNowMs(Date.now()), 0);
    return () => clearTimeout(id);
  }, []);

  // Users state
  const [users, setUsers] = useState<AdminUserRow[]>([]);
  const [userSearch, setUserSearch] = useState("");
  const [userFilter, setUserFilter] = useState<"all" | "active7d" | "flagged" | "banned">(
    "all"
  );
  const [usersLoading, setUsersLoading] = useState(false);
  const [activityDetail, setActivityDetail] = useState<UserActivityDetail | null>(null);
  const [activityLoading, setActivityLoading] = useState(false);
  const [banModalTarget, setBanModalTarget] = useState<AdminUserRow | null>(null);
  const [banReasonInput, setBanReasonInput] = useState("");
  const [banBlockEmail, setBanBlockEmail] = useState(false);
  const [deleteModalTarget, setDeleteModalTarget] = useState<AdminUserRow | null>(null);
  const [deleteBlockEmail, setDeleteBlockEmail] = useState(false);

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
      setRecentEvents(d.recentEvents || []);
    }
  }

  async function loadUsers(q = userSearch, filter = userFilter) {
    setUsersLoading(true);
    try {
      const params = new URLSearchParams();
      if (q.trim()) params.set("q", q.trim());
      if (filter !== "all") params.set("filter", filter);
      const res = await authFetch(`/api/admin/users?${params.toString()}`);
      if (res.ok) {
        const d = await res.json();
        setUsers(d.users || []);
      }
    } finally {
      setUsersLoading(false);
    }
  }

  async function openUserActivity(uid: string) {
    setActivityLoading(true);
    setActivityDetail(null);
    try {
      const res = await authFetch(`/api/admin/users/${uid}`);
      if (res.ok) {
        const d = await res.json();
        setActivityDetail(d);
      }
    } finally {
      setActivityLoading(false);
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
        if (active && d) {
          setStats(d.stats || null);
          setRecentEvents(d.recentEvents || []);
        }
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
    if (userFilter !== "all") params.set("filter", userFilter);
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
  }, [isAdmin, tab, userSearch, userFilter, authFetch]);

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
    patch: {
      role?: "user" | "admin";
      isBanned?: boolean;
      banReason?: string;
      blockEmail?: boolean;
      showOnLeaderboard?: boolean;
      clearFlags?: boolean;
    }
  ) {
    const res = await authFetch(`/api/admin/users/${uid}`, {
      method: "PATCH",
      body: JSON.stringify(patch),
    });
    if (res.ok) {
      await loadUsers();
      await loadOverview();
      if (activityDetail?.user.uid === uid) {
        await openUserActivity(uid);
      }
    }
  }

  async function resetUserProgress(uid: string, email: string) {
    if (
      !window.confirm(
        `Reset all workout logs, habits, measurements, and benchmarks for ${email}?`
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
      if (activityDetail?.user.uid === uid) {
        await openUserActivity(uid);
      }
    }
  }

  async function deleteUserAccount(uid: string, blockEmail: boolean) {
    const res = await authFetch(
      `/api/admin/users/${uid}?action=delete${blockEmail ? "&blockEmail=true" : ""}`,
      {
        method: "DELETE",
      }
    );
    if (res.ok) {
      setDeleteModalTarget(null);
      setDeleteBlockEmail(false);
      if (activityDetail?.user.uid === uid) {
        setActivityDetail(null);
      }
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
        <div className="space-y-5">
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            {[
              { label: "Total Users", value: stats?.totalUsers ?? "—" },
              { label: "Active (7d)", value: stats?.activeUsers7d ?? "—" },
              { label: "Workouts Logged", value: stats?.totalCompletedWorkouts ?? "—" },
              { label: "Media Assets", value: stats?.totalAssets ?? "—" },
              { label: "Flagged Users", value: stats?.flaggedUsers ?? "—" },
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

          <div className="rounded-2xl border border-zinc-800 bg-[#131318] p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <ShieldAlert className="w-4 h-4 text-[#FF4D2D]" />
                <h2 className="text-sm font-black">
                  Recent Activity &amp; Security Feed
                </h2>
                {typeof stats?.securityEvents24h === "number" &&
                  stats.securityEvents24h > 0 && (
                    <span className="px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 text-[10px] font-black">
                      {stats.securityEvents24h} alerts (24h)
                    </span>
                  )}
              </div>

              <div className="flex items-center gap-1.5 text-xs">
                <button
                  type="button"
                  onClick={() => setEventsOnlyAlerts(false)}
                  className={`px-2.5 py-1 rounded-lg font-bold ${
                    !eventsOnlyAlerts
                      ? "bg-[#FF4D2D] text-white"
                      : "bg-zinc-900 text-zinc-400"
                  }`}
                >
                  All Events
                </button>
                <button
                  type="button"
                  onClick={() => setEventsOnlyAlerts(true)}
                  className={`px-2.5 py-1 rounded-lg font-bold ${
                    eventsOnlyAlerts
                      ? "bg-amber-500 text-zinc-950"
                      : "bg-zinc-900 text-zinc-400"
                  }`}
                >
                  Security / Alerts
                </button>
              </div>
            </div>

            {recentEvents.filter(
              (ev) => !eventsOnlyAlerts || ev.severity !== "info"
            ).length === 0 ? (
              <p className="text-xs text-zinc-500 py-4 text-center">
                No recent events recorded yet.
              </p>
            ) : (
              <div className="space-y-1.5 max-h-96 overflow-y-auto pr-1">
                {recentEvents
                  .filter((ev) => !eventsOnlyAlerts || ev.severity !== "info")
                  .map((ev) => (
                    <div
                      key={ev._id}
                      className={`rounded-xl border px-3 py-2 text-xs flex flex-wrap items-center justify-between gap-2 ${
                        ev.severity === "high"
                          ? "border-rose-500/40 bg-rose-500/10"
                          : ev.severity === "warn"
                          ? "border-amber-500/40 bg-amber-500/10"
                          : "border-zinc-800 bg-zinc-900/60"
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span
                            className={`px-1.5 py-0.5 rounded text-[10px] font-black uppercase ${
                              ev.severity === "high"
                                ? "bg-rose-500/20 text-rose-300"
                                : ev.severity === "warn"
                                ? "bg-amber-500/20 text-amber-300"
                                : "bg-zinc-800 text-zinc-300"
                            }`}
                          >
                            {ev.action}
                          </span>
                          {ev.email && (
                            <span className="text-[11px] font-bold text-zinc-200 truncate">
                              {ev.email}
                            </span>
                          )}
                          {ev.ip && ev.ip !== "unknown" && (
                            <span className="text-[10px] text-zinc-500 font-mono">
                              {ev.ip}
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-zinc-300 mt-0.5">
                          {ev.summary}
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="text-[10px] text-zinc-500">
                          {formatRelativeTime(ev.createdAt, nowMs)}
                        </span>
                        {ev.uid && (
                          <button
                            type="button"
                            onClick={() => openUserActivity(ev.uid!)}
                            className="px-2 py-1 rounded-md bg-zinc-800 hover:bg-zinc-700 text-[10px] font-bold text-zinc-200"
                          >
                            Inspect
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Users Tab */}
      {tab === "users" && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 min-w-[220px]">
              <Search className="w-4 h-4 text-zinc-500 absolute left-3 top-2.5" />
              <input
                type="text"
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
                placeholder="Search users by name, email, or UID..."
                className="w-full pl-9 pr-3 py-2 rounded-xl bg-[#131318] border border-zinc-800 text-xs"
              />
            </div>

            <div className="flex flex-wrap gap-1 rounded-xl border border-zinc-800 bg-[#131318] p-1 text-[11px] font-bold">
              {(
                [
                  { id: "all", label: "All" },
                  { id: "active7d", label: "Active 7d" },
                  { id: "flagged", label: "Flagged" },
                  { id: "banned", label: "Banned" },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setUserFilter(f.id)}
                  className={`px-2.5 py-1 rounded-lg transition ${
                    userFilter === f.id
                      ? "bg-[#FF4D2D] text-white"
                      : "text-zinc-400 hover:text-white"
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          {usersLoading ? (
            <div className="h-32 rounded-2xl bg-zinc-900 animate-pulse border border-zinc-800" />
          ) : users.length === 0 ? (
            <div className="rounded-2xl border border-zinc-800 bg-[#131318] p-8 text-center text-xs text-zinc-500">
              No users match this filter.
            </div>
          ) : (
            <div className="space-y-2.5">
              {users.map((u) => {
                const isSelf = firebaseUser?.uid === u.uid;
                const inCooldown = Boolean(
                  u.cooldownUntil &&
                    nowMs > 0 &&
                    new Date(u.cooldownUntil).getTime() > nowMs
                );
                return (
                  <div
                    key={u.uid}
                    className={`rounded-2xl border p-3.5 flex flex-wrap items-center justify-between gap-3 ${
                      u.isBanned
                        ? "border-rose-500/40 bg-rose-500/5"
                        : (u.suspiciousFlagCount || 0) > 0
                        ? "border-amber-500/40 bg-amber-500/5"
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
                            <span
                              className="px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-300 text-[10px] font-black"
                              title={u.banReason || "Suspended"}
                            >
                              BANNED
                            </span>
                          )}
                          {(u.suspiciousFlagCount || 0) > 0 && (
                            <span className="px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 text-[10px] font-black flex items-center gap-1">
                              <AlertTriangle className="w-2.5 h-2.5" />
                              {u.suspiciousFlagCount} FLAG
                              {(u.suspiciousFlagCount || 0) > 1 ? "S" : ""}
                            </span>
                          )}
                          {inCooldown && (
                            <span className="px-1.5 py-0.5 rounded bg-orange-500/20 text-orange-300 text-[10px] font-black">
                              COOLDOWN
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-zinc-400 truncate">
                          {u.email} · {u.completedWorkouts} workouts ·{" "}
                          {u.habitCount ?? 0} habits · {u.customProgramCount ?? 0}{" "}
                          custom splits · Active {formatRelativeTime(u.lastActiveAt, nowMs)}
                        </div>
                        {u.isBanned && u.banReason && (
                          <div className="text-[11px] text-rose-300/80 truncate mt-0.5">
                            Ban reason: {u.banReason}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => openUserActivity(u.uid)}
                        className="px-2.5 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-[11px] font-bold flex items-center gap-1 text-sky-300"
                        title="View user activity and security log"
                      >
                        <Activity className="w-3 h-3" />
                        Activity
                      </button>

                      {(u.suspiciousFlagCount || 0) > 0 && (
                        <button
                          type="button"
                          onClick={() => updateUser(u.uid, { clearFlags: true })}
                          className="px-2.5 py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 text-amber-200 text-[11px] font-bold"
                          title="Clear suspicious flags & cooldown"
                        >
                          Clear Flags
                        </button>
                      )}

                      {!isSelf && (
                        <>
                          <button
                            type="button"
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
                            type="button"
                            onClick={() => {
                              if (u.isBanned) {
                                void updateUser(u.uid, { isBanned: false });
                              } else {
                                setBanModalTarget(u);
                                setBanReasonInput("");
                                setBanBlockEmail(false);
                              }
                            }}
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
                        type="button"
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
                        type="button"
                        onClick={() => resetUserProgress(u.uid, u.email)}
                        className="px-2.5 py-1.5 rounded-lg bg-zinc-800 hover:bg-amber-900/50 text-zinc-300 hover:text-amber-200 text-[11px] font-bold flex items-center gap-1"
                        title="Reset user workout progress"
                      >
                        <RotateCcw className="w-3 h-3" />
                        Reset
                      </button>

                      {!isSelf && (
                        <button
                          type="button"
                          onClick={() => {
                            setDeleteModalTarget(u);
                            setDeleteBlockEmail(false);
                          }}
                          className="px-2.5 py-1.5 rounded-lg bg-zinc-800 hover:bg-rose-900/70 text-zinc-300 hover:text-rose-200 text-[11px] font-bold flex items-center gap-1"
                          title="Permanently delete user"
                        >
                          <Trash2 className="w-3 h-3" />
                          Delete
                        </button>
                      )}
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

      {/* User Activity Drawer/Modal */}
      {(activityLoading || activityDetail) && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-2xl rounded-2xl border border-zinc-800 bg-[#131318] p-5 max-h-[85vh] overflow-y-auto space-y-4">
            <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
              <div>
                <h3 className="font-black text-base flex items-center gap-2">
                  <Activity className="w-4 h-4 text-sky-400" />
                  {activityDetail
                    ? `${activityDetail.user.displayName} · Activity & Audit`
                    : "Loading User Activity..."}
                </h3>
                {activityDetail && (
                  <p className="text-[11px] text-zinc-400 mt-0.5">
                    {activityDetail.user.email} · UID: {activityDetail.user.uid}
                    {activityDetail.isEmailBlocked ? " · EMAIL BLOCKED" : ""}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => {
                  setActivityDetail(null);
                  setActivityLoading(false);
                }}
                className="p-1.5 rounded-lg hover:bg-zinc-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {activityLoading ? (
              <div className="h-40 rounded-xl bg-zinc-900 animate-pulse" />
            ) : activityDetail ? (
              <>
                <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 text-center">
                  {[
                    {
                      label: "Completed",
                      val: activityDetail.counts.completedWorkouts,
                    },
                    { label: "Total Logs", val: activityDetail.counts.totalWorkouts },
                    { label: "Habits", val: activityDetail.counts.habits },
                    {
                      label: "Measures",
                      val: activityDetail.counts.measurements,
                    },
                    { label: "Retests", val: activityDetail.counts.benchmarks },
                    { label: "Splits", val: activityDetail.counts.customPrograms },
                  ].map((item) => (
                    <div
                      key={item.label}
                      className="rounded-xl border border-zinc-800 bg-zinc-900/70 p-2.5"
                    >
                      <div className="text-[10px] text-zinc-400">{item.label}</div>
                      <div className="text-base font-black text-white">{item.val}</div>
                    </div>
                  ))}
                </div>

                <div className="flex flex-wrap gap-3 text-[11px] text-zinc-400">
                  <span className="flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5" />
                    Last active:{" "}
                    <strong className="text-zinc-200">
                      {formatRelativeTime(activityDetail.user.lastActiveAt, nowMs)}
                    </strong>
                  </span>
                  <span>
                    Joined:{" "}
                    <strong className="text-zinc-200">
                      {activityDetail.user.createdAt?.slice(0, 10) || "—"}
                    </strong>
                  </span>
                  <span>
                    Flags:{" "}
                    <strong className="text-amber-300">
                      {activityDetail.user.suspiciousFlagCount || 0}
                    </strong>
                  </span>
                </div>

                <div className="space-y-2">
                  <h4 className="text-xs font-black uppercase tracking-wider text-zinc-400">
                    Recent Workout Sessions ({activityDetail.recentSessions.length})
                  </h4>
                  {activityDetail.recentSessions.length === 0 ? (
                    <p className="text-xs text-zinc-500">No workouts logged.</p>
                  ) : (
                    <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
                      {activityDetail.recentSessions.map((s) => (
                        <div
                          key={s._id}
                          className="rounded-xl border border-zinc-800 bg-zinc-900/60 px-3 py-2 text-xs flex items-center justify-between gap-2"
                        >
                          <div>
                            <span className="font-bold">
                              {s.programKey} · C{s.cycleNumber} W{s.week} Day{" "}
                              {s.dayId}
                            </span>
                            <span className="text-zinc-400 ml-2">
                              {s.sessionDate} · {s.mode.toUpperCase()}
                              {s.durationMinutes ? ` · ${s.durationMinutes}m` : ""}
                            </span>
                          </div>
                          <span
                            className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                              s.completed
                                ? "bg-lime-500/20 text-lime-300"
                                : "bg-zinc-800 text-zinc-400"
                            }`}
                          >
                            {s.completed ? "DONE" : "DRAFT"}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="space-y-2">
                  <h4 className="text-xs font-black uppercase tracking-wider text-zinc-400">
                    Audit &amp; Security Log ({activityDetail.recentEvents.length})
                  </h4>
                  {activityDetail.recentEvents.length === 0 ? (
                    <p className="text-xs text-zinc-500">No events logged yet.</p>
                  ) : (
                    <div className="space-y-1.5 max-h-52 overflow-y-auto pr-1">
                      {activityDetail.recentEvents.map((ev) => (
                        <div
                          key={ev._id}
                          className={`rounded-xl border px-3 py-2 text-xs ${
                            ev.severity === "high"
                              ? "border-rose-500/40 bg-rose-500/10"
                              : ev.severity === "warn"
                              ? "border-amber-500/40 bg-amber-500/10"
                              : "border-zinc-800 bg-zinc-900/60"
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-bold uppercase text-[10px] text-zinc-300">
                              {ev.action}
                            </span>
                            <span className="text-[10px] text-zinc-500">
                              {formatRelativeTime(ev.createdAt, nowMs)}
                              {ev.ip && ev.ip !== "unknown" ? ` · ${ev.ip}` : ""}
                            </span>
                          </div>
                          <div className="text-[11px] text-zinc-300 mt-0.5">
                            {ev.summary}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </>
            ) : null}
          </div>
        </div>
      )}

      {/* Ban User Modal */}
      {banModalTarget && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl border border-rose-500/40 bg-[#131318] p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-black text-sm text-rose-200 flex items-center gap-2">
                <Ban className="w-4 h-4 text-rose-400" />
                Ban {banModalTarget.displayName}
              </h3>
              <button
                type="button"
                onClick={() => setBanModalTarget(null)}
                className="p-1 rounded-lg hover:bg-zinc-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-zinc-400">
              Disables {banModalTarget.email} in Firebase Auth, revokes active sessions, hides them from the leaderboard, and blocks all API access.
            </p>
            <div className="space-y-2">
              <label className="text-[11px] font-bold text-zinc-300 block">
                Suspension Reason (shown to user)
              </label>
              <input
                type="text"
                value={banReasonInput}
                onChange={(e) => setBanReasonInput(e.target.value)}
                placeholder="e.g. Automated spam / leaderboard manipulation"
                className="w-full rounded-xl bg-zinc-900 border border-zinc-800 px-3 py-2 text-xs text-white"
              />
            </div>
            <label className="flex items-center gap-2 text-xs text-zinc-300 cursor-pointer">
              <input
                type="checkbox"
                checked={banBlockEmail}
                onChange={(e) => setBanBlockEmail(e.target.checked)}
                className="accent-rose-500"
              />
              Also block email ({banModalTarget.email}) from re-registering
            </label>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setBanModalTarget(null)}
                className="px-3.5 py-2 rounded-xl bg-zinc-800 text-xs font-bold"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={async () => {
                  const target = banModalTarget;
                  setBanModalTarget(null);
                  await updateUser(target.uid, {
                    isBanned: true,
                    banReason: banReasonInput.trim() || undefined,
                    blockEmail: banBlockEmail,
                  });
                }}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-black"
              >
                Confirm Ban
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete User Modal */}
      {deleteModalTarget && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl border border-rose-500/40 bg-[#131318] p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-black text-sm text-rose-200 flex items-center gap-2">
                <Trash2 className="w-4 h-4 text-rose-400" />
                Delete {deleteModalTarget.displayName}?
              </h3>
              <button
                type="button"
                onClick={() => setDeleteModalTarget(null)}
                className="p-1 rounded-lg hover:bg-zinc-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-zinc-400">
              Permanently deletes <strong className="text-white">{deleteModalTarget.email}</strong>, all workout logs, habits, measurements, benchmarks, custom programs, and their Firebase Auth account. This cannot be undone.
            </p>
            <label className="flex items-center gap-2 text-xs text-zinc-300 cursor-pointer">
              <input
                type="checkbox"
                checked={deleteBlockEmail}
                onChange={(e) => setDeleteBlockEmail(e.target.checked)}
                className="accent-rose-500"
              />
              Also block email from creating a new account
            </label>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteModalTarget(null)}
                className="px-3.5 py-2 rounded-xl bg-zinc-800 text-xs font-bold"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() =>
                  deleteUserAccount(deleteModalTarget.uid, deleteBlockEmail)
                }
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-black"
              >
                Delete User Permanently
              </button>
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
