import { getApps, getApp, initializeApp, cert } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { NextRequest } from "next/server";
import { connectDB } from "./mongodb";
import { UserProfile, IUserProfile } from "@/models/UserProfile";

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
  const app = getAdminApp();
  const decoded = await getAuth(app).verifyIdToken(token);

  const email = (decoded.email || "").toLowerCase();
  const adminFlag = isAdminEmail(email);

  await connectDB();
  let user = await UserProfile.findOne({ uid: decoded.uid }).lean<IUserProfile>();

  if (!user) {
    const created = await UserProfile.create({
      uid: decoded.uid,
      email,
      displayName: decoded.name || email.split("@")[0] || "Athlete",
      photoURL: decoded.picture || undefined,
      role: adminFlag ? "admin" : "user",
      startDate: new Date().toISOString().slice(0, 10),
      defaultMode: "home",
      language: "en",
    });
    user = created.toObject();
  } else if (adminFlag && user.role !== "admin") {
    await UserProfile.updateOne({ uid: decoded.uid }, { $set: { role: "admin" } });
    user.role = "admin";
  }

  if (user.isBanned) {
    throw new Error("BANNED");
  }

  return {
    uid: decoded.uid,
    email,
    user,
    isAdmin: user.role === "admin" || adminFlag,
  };
}
