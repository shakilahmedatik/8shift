import { getApps, getApp, initializeApp, cert } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { NextRequest } from "next/server";
import { connectDB } from "./mongodb";
import { UserProfile, IUserProfile } from "@/models/UserProfile";
import { BlockedEmail } from "@/models/BlockedEmail";
import { BannedError, CooldownError } from "./api-utils";
import { checkRateLimit, getClientIp, logActivityEvent } from "./security";

function getAdminApp() {
  if (getApps().length > 0) {
    return getApp();
  }

  const projectId = process.env.FIREBASE_ADMIN_PROJECT_ID;
  const clientEmail = process.env.FIREBASE_ADMIN_CLIENT_EMAIL;
  const privateKey = process.env.FIREBASE_ADMIN_PRIVATE_KEY?.replace(/\\n/g, "\n");

  if (!projectId || !clientEmail || !privateKey) {
    throw new Error(
      "Missing FIREBASE_ADMIN_PROJECT_ID, FIREBASE_ADMIN_CLIENT_EMAIL, or FIREBASE_ADMIN_PRIVATE_KEY"
    );
  }

  return initializeApp({
    credential: cert({
      projectId,
      clientEmail,
      privateKey,
    }),
  });
}

export function isAdminEmail(email?: string | null): boolean {
  if (!email) return false;
  const list = (process.env.ADMIN_EMAILS || "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  return list.includes(email.toLowerCase());
}

export async function setFirebaseUserDisabled(
  uid: string,
  disabled: boolean
): Promise<void> {
  try {
    const auth = getAuth(getAdminApp());
    await auth.updateUser(uid, { disabled });
    if (disabled) {
      await auth.revokeRefreshTokens(uid);
    }
  } catch (err) {
    const code = (err as { code?: string })?.code;
    if (code !== "auth/user-not-found") {
      console.error("setFirebaseUserDisabled error:", err);
    }
  }
}

export async function deleteFirebaseUser(uid: string): Promise<void> {
  try {
    const auth = getAuth(getAdminApp());
    await auth.deleteUser(uid);
  } catch (err) {
    const code = (err as { code?: string })?.code;
    if (code !== "auth/user-not-found") {
      console.error("deleteFirebaseUser error:", err);
    }
  }
}

export interface AuthenticatedContext {
  uid: string;
  email: string;
  user: IUserProfile;
  isAdmin: boolean;
}

export async function requireAuth(req: NextRequest): Promise<AuthenticatedContext> {
  const authHeader = req.headers.get("authorization");
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    throw new Error("UNAUTHORIZED");
  }

  const token = authHeader.slice("Bearer ".length).trim();
  if (!token || token.length > 8192) {
    throw new Error("UNAUTHORIZED");
  }

  const app = getAdminApp();
  const decoded = await getAuth(app).verifyIdToken(token);

  const email = (decoded.email || "").toLowerCase();
  const adminFlag = isAdminEmail(email);

  await connectDB();

  if (email && !adminFlag) {
    const blocked = await BlockedEmail.findOne({ email }).lean();
    if (blocked) {
      void setFirebaseUserDisabled(decoded.uid, true);
      throw new Error("EMAIL_BLOCKED");
    }
  }

  let user = await UserProfile.findOne({ uid: decoded.uid }).lean<IUserProfile>();

  if (!user) {
    const ip = getClientIp(req);
    const signupLimit = await checkRateLimit({
      key: `signup:${ip}`,
      limit: 20,
      windowMs: 60 * 60 * 1000,
    });
    if (!signupLimit.allowed) {
      void logActivityEvent({
        uid: decoded.uid,
        email,
        ip,
        category: "security",
        action: "signup_rate_limited",
        severity: "high",
        summary: `Blocked rapid new account creation from IP ${ip}`,
      });
      throw new Error("RATE_LIMITED");
    }

    const created = await UserProfile.create({
      uid: decoded.uid,
      email,
      displayName: decoded.name || email.split("@")[0] || "Athlete",
      photoURL: decoded.picture || undefined,
      role: adminFlag ? "admin" : "user",
      startDate: new Date().toISOString().slice(0, 10),
      defaultMode: "home",
      lastActiveAt: new Date(),
    });
    user = created.toObject();
    void logActivityEvent({
      uid: decoded.uid,
      email,
      ip,
      category: "account",
      action: "account_created",
      severity: "info",
      summary: `New user profile provisioned (${email})`,
    });
  } else {
    if (adminFlag && user.role !== "admin") {
      await UserProfile.updateOne({ uid: decoded.uid }, { $set: { role: "admin" } });
      user.role = "admin";
    }

    // Throttle lastActiveAt writes to once per 5 minutes per user to save free-tier DB writes
    const lastActiveMs = user.lastActiveAt ? new Date(user.lastActiveAt).getTime() : 0;
    if (Date.now() - lastActiveMs > 5 * 60 * 1000) {
      void UserProfile.updateOne(
        { uid: decoded.uid },
        { $set: { lastActiveAt: new Date() } }
      ).catch(() => {});
    }
  }

  if (user.isBanned) {
    throw new BannedError(user.banReason);
  }

  const isAdmin = user.role === "admin" || adminFlag;

  if (!isAdmin && req.method !== "GET" && user.cooldownUntil) {
    const cooldownEnd = new Date(user.cooldownUntil).getTime();
    if (cooldownEnd > Date.now()) {
      const retryAfterSec = Math.max(1, Math.ceil((cooldownEnd - Date.now()) / 1000));
      throw new CooldownError(retryAfterSec);
    }
  }

  return {
    uid: decoded.uid,
    email,
    user,
    isAdmin,
  };
}
