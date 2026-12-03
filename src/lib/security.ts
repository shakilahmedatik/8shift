import { NextRequest } from "next/server";
import { connectDB } from "@/lib/mongodb";
import { RateLimitBucket } from "@/models/RateLimitBucket";
import { ActivityEvent, type ActivityCategory, type ActivitySeverity } from "@/models/ActivityEvent";
import { UserProfile } from "@/models/UserProfile";
import { MAX_JSON_BODY_BYTES } from "@/lib/validation";

interface L1Bucket {
  count: number;
  resetAt: number;
}

const L1_LIMITER = new Map<string, L1Bucket>();
const L1_MAX_ENTRIES = 5000;

interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

const WARM_CACHE = new Map<string, CacheEntry<unknown>>();

export function getCachedValue<T>(key: string): T | null {
  const entry = WARM_CACHE.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    WARM_CACHE.delete(key);
    return null;
  }
  return entry.value as T;
}

export function setCachedValue<T>(key: string, value: T, ttlMs: number): void {
  if (WARM_CACHE.size > 500) {
    const firstKey = WARM_CACHE.keys().next().value;
    if (firstKey) WARM_CACHE.delete(firstKey);
  }
  WARM_CACHE.set(key, { value, expiresAt: Date.now() + ttlMs });
}

export function invalidateCachePrefix(prefix: string): void {
  for (const key of WARM_CACHE.keys()) {
    if (key.startsWith(prefix)) {
      WARM_CACHE.delete(key);
    }
  }
}

export function getClientIp(req: NextRequest): string {
  const xff = req.headers.get("x-forwarded-for");
  if (xff) {
    const first = xff.split(",")[0]?.trim();
    if (first) return first.slice(0, 64);
  }
  const realIp = req.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp.slice(0, 64);
  return "unknown";
}

export async function readJsonWithLimit<T = Record<string, unknown>>(
  req: NextRequest,
  maxBytes = MAX_JSON_BODY_BYTES
): Promise<T> {
  const contentLengthHeader = req.headers.get("content-length");
  if (contentLengthHeader) {
    const declared = Number(contentLengthHeader);
    if (Number.isFinite(declared) && declared > maxBytes) {
      throw new Error("PAYLOAD_TOO_LARGE");
    }
  }

  let rawText = "";
  try {
    rawText = await req.text();
  } catch {
    throw new Error("INVALID_JSON");
  }

  if (Buffer.byteLength(rawText, "utf8") > maxBytes) {
    throw new Error("PAYLOAD_TOO_LARGE");
  }

  if (!rawText.trim()) {
    return {} as T;
  }

  try {
    return JSON.parse(rawText) as T;
  } catch {
    throw new Error("INVALID_JSON");
  }
}

function checkL1RateLimit(
  bucketKey: string,
  limit: number,
  windowMs: number
): { allowed: boolean; count: number; retryAfterSec: number } {
  const now = Date.now();
  if (L1_LIMITER.size >= L1_MAX_ENTRIES) {
    for (const [k, v] of L1_LIMITER.entries()) {
      if (v.resetAt <= now) L1_LIMITER.delete(k);
    }
    if (L1_LIMITER.size >= L1_MAX_ENTRIES) {
      L1_LIMITER.clear();
    }
  }

  const existing = L1_LIMITER.get(bucketKey);
  if (!existing || existing.resetAt <= now) {
    L1_LIMITER.set(bucketKey, { count: 1, resetAt: now + windowMs });
    return { allowed: true, count: 1, retryAfterSec: Math.ceil(windowMs / 1000) };
  }

  existing.count += 1;
  const retryAfterSec = Math.max(1, Math.ceil((existing.resetAt - now) / 1000));
  return {
    allowed: existing.count <= limit,
    count: existing.count,
    retryAfterSec,
  };
}

export interface RateLimitOptions {
  key: string;
  limit: number;
  windowMs: number;
  l1Only?: boolean;
}

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSec: number;
}

export async function checkRateLimit(opts: RateLimitOptions): Promise<RateLimitResult> {
  const { key, limit, windowMs, l1Only = false } = opts;
  const now = Date.now();
  const windowSlot = Math.floor(now / windowMs);
  const windowEnd = (windowSlot + 1) * windowMs;
  const retryAfterSec = Math.max(1, Math.ceil((windowEnd - now) / 1000));
  const slottedKey = `${key}:${windowSlot}`;

  // L1 in-memory burst shield: drops floods before touching MongoDB
  const l1 = checkL1RateLimit(slottedKey, limit, windowMs);
  if (!l1.allowed) {
    return { allowed: false, remaining: 0, retryAfterSec: l1.retryAfterSec };
  }

  if (l1Only || !process.env.MONGODB_URI) {
    return {
      allowed: true,
      remaining: Math.max(0, limit - l1.count),
      retryAfterSec,
    };
  }

  try {
    await connectDB();
    const doc = await RateLimitBucket.findOneAndUpdate(
      { key: slottedKey },
      {
        $inc: { count: 1 },
        $setOnInsert: { expiresAt: new Date(windowEnd + 5000) },
      },
      { upsert: true, returnDocument: "after" }
    ).lean();

    const count = doc?.count || 1;
    if (count > limit) {
      return { allowed: false, remaining: 0, retryAfterSec };
    }
    return {
      allowed: true,
      remaining: Math.max(0, limit - count),
      retryAfterSec,
    };
  } catch {
    // Fail open on transient DB errors so legitimate traffic isn't dropped
    return {
      allowed: true,
      remaining: Math.max(0, limit - l1.count),
      retryAfterSec,
    };
  }
}

export class RateLimitError extends Error {
  retryAfterSec: number;
  constructor(message: string, retryAfterSec: number) {
    super(message);
    this.retryAfterSec = retryAfterSec;
  }
}

export async function enforceRateLimit(
  req: NextRequest,
  opts: {
    scope: string;
    identifier?: string;
    limit: number;
    windowMs: number;
    l1Only?: boolean;
    uid?: string;
    email?: string;
  }
): Promise<void> {
  const ip = getClientIp(req);
  const id = opts.identifier || ip;
  const res = await checkRateLimit({
    key: `${opts.scope}:${id}`,
    limit: opts.limit,
    windowMs: opts.windowMs,
    l1Only: opts.l1Only,
  });

  if (!res.allowed) {
    void logActivityEvent({
      uid: opts.uid,
      email: opts.email,
      ip,
      category: "security",
      action: "rate_limit_hit",
      severity: "warn",
      summary: `Rate limit hit on ${opts.scope} (${opts.limit}/${Math.round(opts.windowMs / 1000)}s)`,
      metadata: { scope: opts.scope, retryAfterSec: res.retryAfterSec },
    });
    throw new RateLimitError("RATE_LIMITED", res.retryAfterSec);
  }
}

export async function logActivityEvent(input: {
  uid?: string;
  email?: string;
  ip?: string;
  category: ActivityCategory;
  action: string;
  severity?: ActivitySeverity;
  summary: string;
  metadata?: Record<string, unknown>;
}): Promise<void> {
  if (!process.env.MONGODB_URI) return;
  try {
    await connectDB();
    const severity = input.severity || "info";
    await ActivityEvent.create({
      uid: input.uid,
      email: input.email?.toLowerCase(),
      ip: input.ip,
      category: input.category,
      action: input.action,
      severity,
      summary: input.summary.slice(0, 280),
      metadata: input.metadata,
      createdAt: new Date(),
    });

    if (input.uid && (severity === "warn" || severity === "high")) {
      const now = new Date();
      const updated = await UserProfile.findOneAndUpdate(
        { uid: input.uid },
        {
          $inc: { suspiciousFlagCount: 1 },
          $set: { lastFlaggedAt: now },
        },
        { returnDocument: "after" }
      )
        .select("suspiciousFlagCount cooldownUntil")
        .lean();

      // Temporary 10-minute cooldown only after repeated recent flags (never permanent auto-ban)
      if (updated && (updated.suspiciousFlagCount || 0) >= 6) {
        const recentHighCount = await ActivityEvent.countDocuments({
          uid: input.uid,
          severity: { $in: ["warn", "high"] },
          createdAt: { $gte: new Date(Date.now() - 15 * 60 * 1000) },
        });
        if (recentHighCount >= 6) {
          await UserProfile.updateOne(
            { uid: input.uid },
            { $set: { cooldownUntil: new Date(Date.now() + 10 * 60 * 1000) } }
          );
        }
      }
    }
  } catch (err) {
    console.error("logActivityEvent error:", err);
  }
}
