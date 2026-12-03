import { NextResponse } from "next/server";
import { RateLimitError } from "./security";

export class BannedError extends Error {
  banReason?: string;
  constructor(banReason?: string) {
    super("BANNED");
    this.banReason = banReason;
  }
}

export class CooldownError extends Error {
  retryAfterSec: number;
  constructor(retryAfterSec: number) {
    super("COOLDOWN");
    this.retryAfterSec = retryAfterSec;
  }
}

export function handleApiError(err: unknown) {
  if (
    err &&
    typeof err === "object" &&
    "digest" in err &&
    (err as { digest?: string }).digest === "NEXT_PRERENDER_INTERRUPTED"
  ) {
    throw err;
  }

  if (err instanceof BannedError) {
    return NextResponse.json(
      {
        error: err.banReason
          ? `Account suspended: ${err.banReason}`
          : "Account suspended by admin",
        code: "BANNED",
        banReason: err.banReason || null,
      },
      { status: 403 }
    );
  }

  if (err instanceof CooldownError) {
    return NextResponse.json(
      {
        error: "Temporarily throttled due to unusual activity. Please wait a few minutes.",
        code: "COOLDOWN",
        retryAfterSec: err.retryAfterSec,
      },
      {
        status: 429,
        headers: { "Retry-After": String(err.retryAfterSec) },
      }
    );
  }

  if (err instanceof RateLimitError) {
    return NextResponse.json(
      {
        error: "Too many requests. Please slow down.",
        code: "RATE_LIMITED",
        retryAfterSec: err.retryAfterSec,
      },
      {
        status: 429,
        headers: { "Retry-After": String(err.retryAfterSec) },
      }
    );
  }

  if (err instanceof Error) {
    if (err.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (err.message === "FORBIDDEN") {
      return NextResponse.json({ error: "Forbidden: Admin access required" }, { status: 403 });
    }
    if (err.message === "BANNED") {
      return NextResponse.json(
        { error: "Account suspended by admin", code: "BANNED" },
        { status: 403 }
      );
    }
    if (err.message === "EMAIL_BLOCKED") {
      return NextResponse.json(
        {
          error: "This email address has been blocked by an administrator.",
          code: "EMAIL_BLOCKED",
        },
        { status: 403 }
      );
    }
    if (err.message === "PAYLOAD_TOO_LARGE") {
      return NextResponse.json(
        { error: "Request payload exceeds the 100KB limit." },
        { status: 413 }
      );
    }
    if (err.message === "INVALID_JSON") {
      return NextResponse.json({ error: "Invalid JSON request body." }, { status: 400 });
    }
    console.error("API Error:", err.message);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
  return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
}
