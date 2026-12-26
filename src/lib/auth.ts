import crypto from "crypto";
import { cookies, headers } from "next/headers";
import { SignJWT, jwtVerify } from "jose";
import { prisma } from "@/lib/db";
import { normalizePlan } from "@/lib/plans";

const SESSION_COOKIE = "ff_session";

function getJwtSecret(): Uint8Array {
  const secret = process.env.AUTH_SECRET;
  if (!secret && process.env.NODE_ENV === "production") {
    throw new Error("AUTH_SECRET environment variable must be set in production.");
  }
  return new TextEncoder().encode(
    secret || "flowforge-dev-jwt-secret-change-in-production"
  );
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const [salt, keyHex] = stored.split(":");
  if (!salt || !keyHex) return false;
  const keyBuf = Buffer.from(keyHex, "hex");
  const derivedBuf = crypto.scryptSync(password, salt, 64);
  if (keyBuf.length !== derivedBuf.length) return false;
  return crypto.timingSafeEqual(keyBuf, derivedBuf);
}

export async function signJwt(user: {
  id: string;
  email: string;
  name: string;
}): Promise<string> {
  return new SignJWT({ email: user.email, name: user.name })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(user.id)
    .setIssuedAt()
    .setExpirationTime("7d")
    .sign(getJwtSecret());
}

export async function verifyJwt(token: string): Promise<string | null> {
  try {
    const { payload } = await jwtVerify(token, getJwtSecret());
    return typeof payload.sub === "string" ? payload.sub : null;
  } catch {
    return null;
  }
}

export async function verifyJwtClaims(token: string): Promise<{
  id: string;
  email: string;
  name: string;
} | null> {
  try {
    const { payload } = await jwtVerify(token, getJwtSecret());
    if (typeof payload.sub !== "string") return null;
    return {
      id: payload.sub,
      email: typeof payload.email === "string" ? payload.email : "",
      name: typeof payload.name === "string" ? payload.name : "FlowForge User",
    };
  } catch {
    return null;
  }
}

export async function getSessionUserFromCookie(): Promise<{
  id: string;
  email: string;
  name: string;
} | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  return verifyJwtClaims(token);
}

export async function getCurrentUser() {
  const headerStore = await headers();
  const authHeader = headerStore.get("authorization");
  let token: string | undefined;

  if (authHeader?.startsWith("Bearer ")) {
    token = authHeader.slice(7).trim();
  } else {
    const cookieStore = await cookies();
    token = cookieStore.get(SESSION_COOKIE)?.value;
  }

  if (!token) return null;

  const userId = await verifyJwt(token);
  if (!userId) return null;

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      email: true,
      name: true,
      avatarUrl: true,
      authProvider: true,
      plan: true,
      planInterval: true,
      subscriptionStatus: true,
      paymentProvider: true,
      planCurrentPeriodEnd: true,
    },
  });
  if (!user) return null;
  const isExpiredCanceling =
    user.subscriptionStatus === "canceling" &&
    user.planCurrentPeriodEnd !== null &&
    user.planCurrentPeriodEnd.getTime() < Date.now();

  return {
    ...user,
    plan: normalizePlan(isExpiredCanceling ? "free" : user.plan, user.email),
    subscriptionStatus: isExpiredCanceling ? "canceled" : user.subscriptionStatus,
  };
}

export async function setSessionCookie(user: {
  id: string;
  email: string;
  name: string;
}): Promise<string> {
  const jwt = await signJwt(user);
  const store = await cookies();
  const headerStore = await headers();
  const proto = headerStore.get("x-forwarded-proto") ?? "";
  const isHttps = proto.split(",")[0].trim() === "https";
  store.set(SESSION_COOKIE, jwt, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production" && isHttps,
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  });
  return jwt;
}

export async function clearSessionCookie() {
  const store = await cookies();
  store.delete(SESSION_COOKIE);
}

export function hashOtpCode(code: string): string {
  return crypto.createHash("sha256").update(code.trim()).digest("hex");
}

export async function signPasswordResetToken(user: {
  id: string;
  email: string;
  code: string;
}): Promise<string> {
  return new SignJWT({
    email: user.email,
    otpHash: hashOtpCode(user.code),
    purpose: "password-reset",
  })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(user.id)
    .setIssuedAt()
    .setExpirationTime("15m")
    .sign(getJwtSecret());
}

export async function verifyPasswordResetToken(
  token: string,
  code: string
): Promise<{ userId: string; email: string } | null> {
  try {
    const { payload } = await jwtVerify(token, getJwtSecret());
    if (
      payload.purpose !== "password-reset" ||
      typeof payload.sub !== "string" ||
      typeof payload.email !== "string" ||
      typeof payload.otpHash !== "string"
    ) {
      return null;
    }
    const providedBuf = Buffer.from(hashOtpCode(code), "hex");
    const expectedBuf = Buffer.from(payload.otpHash, "hex");
    if (providedBuf.length !== expectedBuf.length) return null;
    if (!crypto.timingSafeEqual(providedBuf, expectedBuf)) return null;
    return { userId: payload.sub, email: payload.email };
  } catch {
    return null;
  }
}
