import type { NextRequest } from "next/server";
import { getMailConfig } from "@/lib/config";
import { sendContactMail } from "@/lib/mail";
import { checkRateLimit } from "@/lib/rate-limit";
import { ContactSubmissionSchema } from "@/lib/schema";

const MIN_FILL_TIME_MS = 1500;
const TURNSTILE_VERIFY_URL = "https://challenges.cloudflare.com/turnstile/v0/siteverify";

function getClientIp(request: NextRequest): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  const realIp = request.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;
  return "127.0.0.1";
}

async function verifyTurnstile(secret: string, token: string, ip: string): Promise<boolean> {
  try {
    const body = new URLSearchParams({
      secret,
      response: token,
      remoteip: ip,
    });
    const res = await fetch(TURNSTILE_VERIFY_URL, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body,
    });
    if (!res.ok) return false;
    const json = (await res.json()) as { success?: boolean };
    return json.success === true;
  } catch {
    return false;
  }
}

export async function POST(request: NextRequest) {
  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return Response.json({ ok: false, error: "Invalid request payload." }, { status: 400 });
  }

  const parsed = ContactSubmissionSchema.safeParse(rawBody);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0];
    return Response.json(
      { ok: false, error: firstIssue?.message ?? "Please check the form fields and try again." },
      { status: 400 }
    );
  }

  const data = parsed.data;

  // Honeypot field: silently drop bot submissions without sending or revealing detection
  if (data.company.trim().length > 0) {
    return Response.json({ ok: true, message: "Thanks, I'll reply soon." }, { status: 200 });
  }

  // Minimum fill time guard
  const elapsedMs = Date.now() - data.formStartedAt;
  if (elapsedMs < MIN_FILL_TIME_MS || data.formStartedAt <= 0) {
    return Response.json(
      { ok: false, error: "Please take a moment before submitting the form." },
      { status: 400 }
    );
  }

  // Per-IP sliding-window rate limit
  const clientIp = getClientIp(request);
  const rate = checkRateLimit(clientIp);
  if (!rate.allowed) {
    return Response.json(
      {
        ok: false,
        error: "Too many messages sent. Please wait a few minutes or email me directly below.",
      },
      {
        status: 429,
        headers: { "Retry-After": String(rate.retryAfterSeconds) },
      }
    );
  }

  const mailConfig = getMailConfig();

  // Optional Turnstile verification when secret is configured
  if (mailConfig.turnstileSecret) {
    if (!data.turnstileToken) {
      return Response.json(
        { ok: false, error: "Please complete the verification challenge." },
        { status: 400 }
      );
    }
    const validToken = await verifyTurnstile(
      mailConfig.turnstileSecret,
      data.turnstileToken,
      clientIp
    );
    if (!validToken) {
      return Response.json(
        { ok: false, error: "Verification check failed. Please try again." },
        { status: 400 }
      );
    }
  }

  const subjectLine = data.subject
    ? `[Portfolio · ${data.subject}] Message from ${data.name}`
    : `[Portfolio] Message from ${data.name}`;

  const result = await sendContactMail(
    {
      fromName: data.name,
      replyTo: data.email,
      subject: subjectLine,
      message: data.message,
    },
    mailConfig
  );

  if (!result.ok) {
    const status = result.code === "UNCONFIGURED" ? 503 : 502;
    return Response.json({ ok: false, error: result.message }, { status });
  }

  return Response.json({ ok: true, message: "Thanks, I'll reply soon." }, { status: 200 });
}
