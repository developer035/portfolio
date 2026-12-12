import crypto from "node:crypto";
import { io } from "next/cache";
import { cookies } from "next/headers";
import type { NextRequest } from "next/server";

export const ADMIN_SESSION_COOKIE = "portfolio_admin_session";
export const ADMIN_SESSION_TTL_SECONDS = 60 * 60 * 24 * 7;

function sha256(value: string): Buffer {
  return crypto.createHash("sha256").update(value, "utf8").digest();
}

function signSessionPayload(payload: string, secret: string): string {
  return crypto.createHmac("sha256", sha256(secret)).update(payload, "utf8").digest("hex");
}

export function timingSafeSecretEqual(provided: string, expected: string): boolean {
  if (!provided || !expected) return false;
  return crypto.timingSafeEqual(sha256(provided), sha256(expected));
}

export function createAdminSessionToken(secret: string): string {
  const expiresAtMs = Date.now() + ADMIN_SESSION_TTL_SECONDS * 1000;
  const payload = String(expiresAtMs);
  const sig = signSessionPayload(payload, secret);
  return `${payload}.${sig}`;
}

export function verifyAdminSessionToken(token: string, secret: string): boolean {
  if (!token || !secret) return false;
  const dotIdx = token.indexOf(".");
  if (dotIdx <= 0) return false;

  const payload = token.slice(0, dotIdx);
  const providedSig = token.slice(dotIdx + 1);
  if (!/^\d+$/.test(payload) || !/^[a-f0-9]+$/i.test(providedSig)) {
    return false;
  }

  const expiresAtMs = Number(payload);
  if (!Number.isFinite(expiresAtMs) || Date.now() >= expiresAtMs) {
    return false;
  }

  const expectedSig = signSessionPayload(payload, secret);
  const providedBuf = Buffer.from(providedSig, "utf8");
  const expectedBuf = Buffer.from(expectedSig, "utf8");
  if (providedBuf.length !== expectedBuf.length) {
    return false;
  }
  return crypto.timingSafeEqual(providedBuf, expectedBuf);
}

export function getAdminSessionCookieOptions(maxAgeSeconds: number = ADMIN_SESSION_TTL_SECONDS) {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: maxAgeSeconds,
  };
}

export function adminJson(request: NextRequest, body: unknown, init?: ResponseInit): Response {
  void request;
  const headers = new Headers(init?.headers);
  headers.set("Cache-Control", "no-store");

  return Response.json(body, {
    ...init,
    headers,
  });
}

export function handleAdminOptions(request: NextRequest): Response {
  void request;
  return new Response(null, { status: 204 });
}

function extractBearerOrHeaderSecret(request: NextRequest): string {
  const authHeader = request.headers.get("authorization")?.trim() ?? "";
  if (authHeader.toLowerCase().startsWith("bearer ")) {
    return authHeader.slice(7).trim();
  }
  return request.headers.get("x-admin-secret")?.trim() ?? "";
}

export function isAdminRequestAuthorized(request: NextRequest): boolean {
  const expectedSecret = process.env.ADMIN_API_SECRET?.trim() ?? "";
  if (!expectedSecret) return false;

  const headerSecret = extractBearerOrHeaderSecret(request);
  if (headerSecret && timingSafeSecretEqual(headerSecret, expectedSecret)) {
    return true;
  }

  const sessionToken = request.cookies.get(ADMIN_SESSION_COOKIE)?.value ?? "";
  return verifyAdminSessionToken(sessionToken, expectedSecret);
}

export async function isAdminServerSessionValid(): Promise<boolean> {
  const expectedSecret = process.env.ADMIN_API_SECRET?.trim() ?? "";
  if (!expectedSecret) return false;

  const cookieStore = await cookies();
  await io();
  const token = cookieStore.get(ADMIN_SESSION_COOKIE)?.value ?? "";
  return verifyAdminSessionToken(token, expectedSecret);
}

export function requireAdminAuth(request: NextRequest): Response | null {
  const expectedSecret = process.env.ADMIN_API_SECRET?.trim() ?? "";
  if (!expectedSecret) {
    return adminJson(
      request,
      {
        ok: false,
        error: "ADMIN_API_SECRET is not configured on the server.",
      },
      { status: 503 }
    );
  }

  if (!isAdminRequestAuthorized(request)) {
    return adminJson(
      request,
      {
        ok: false,
        error: "Unauthorized.",
      },
      { status: 401 }
    );
  }

  return null;
}

export function isValidRevalidateSecret(request: NextRequest): boolean {
  const secret =
    process.env.REVALIDATE_SECRET?.trim() || process.env.ADMIN_API_SECRET?.trim() || "";
  if (!secret) return false;

  const provided =
    extractBearerOrHeaderSecret(request) ||
    request.headers.get("x-revalidate-secret")?.trim() ||
    "";
  if (provided && timingSafeSecretEqual(provided, secret)) {
    return true;
  }

  const adminSecret = process.env.ADMIN_API_SECRET?.trim() ?? "";
  const sessionToken = request.cookies.get(ADMIN_SESSION_COOKIE)?.value ?? "";
  return Boolean(adminSecret && verifyAdminSessionToken(sessionToken, adminSecret));
}
