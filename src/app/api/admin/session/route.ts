import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import {
  ADMIN_SESSION_COOKIE,
  createAdminSessionToken,
  getAdminSessionCookieOptions,
  isAdminRequestAuthorized,
  timingSafeSecretEqual,
} from "@/lib/auth/admin";
import { isMongoConfigured } from "@/lib/db/mongo";
import { getR2Status } from "@/lib/media/r2";

const LoginBodySchema = z
  .object({
    secret: z.string().trim().min(1, "Passphrase is required."),
  })
  .strict();

export async function GET(request: NextRequest) {
  const adminConfigured = Boolean(process.env.ADMIN_API_SECRET?.trim());
  const authenticated = isAdminRequestAuthorized(request);
  const r2 = getR2Status();

  return NextResponse.json(
    {
      ok: true,
      authenticated,
      adminConfigured,
      status: {
        mongoConfigured: isMongoConfigured(),
        r2Configured: r2.configured,
        r2Bucket: r2.bucket,
        r2PublicUrl: r2.publicUrl,
      },
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}

export async function POST(request: NextRequest) {
  const expectedSecret = process.env.ADMIN_API_SECRET?.trim() ?? "";
  if (!expectedSecret) {
    return NextResponse.json(
      { ok: false, error: "ADMIN_API_SECRET is not configured on the server." },
      { status: 503, headers: { "Cache-Control": "no-store" } }
    );
  }

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json(
      { ok: false, error: "Invalid JSON payload." },
      { status: 400, headers: { "Cache-Control": "no-store" } }
    );
  }

  const parsed = LoginBodySchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid passphrase." },
      { status: 400, headers: { "Cache-Control": "no-store" } }
    );
  }

  if (!timingSafeSecretEqual(parsed.data.secret, expectedSecret)) {
    return NextResponse.json(
      { ok: false, error: "Incorrect admin passphrase." },
      { status: 401, headers: { "Cache-Control": "no-store" } }
    );
  }

  const token = createAdminSessionToken(expectedSecret);
  const response = NextResponse.json(
    { ok: true, authenticated: true },
    { headers: { "Cache-Control": "no-store" } }
  );
  response.cookies.set(ADMIN_SESSION_COOKIE, token, getAdminSessionCookieOptions());
  return response;
}

export async function DELETE() {
  const response = NextResponse.json(
    { ok: true, authenticated: false },
    { headers: { "Cache-Control": "no-store" } }
  );
  response.cookies.set(ADMIN_SESSION_COOKIE, "", getAdminSessionCookieOptions(0));
  return response;
}
