import type { NextRequest } from "next/server";
import { z } from "zod";
import { adminJson, requireAdminAuth } from "@/lib/auth/admin";
import { CmsConflictError, CmsNotFoundError } from "@/lib/cms/repository";
import { isMongoConfigured } from "@/lib/db/mongo";
import { R2ConfigurationError, R2ValidationError } from "@/lib/media/r2";
import { formatZodError } from "@/lib/schema";

export function handleAdminError(request: NextRequest, error: unknown): Response {
  if (error instanceof z.ZodError) {
    return adminJson(
      request,
      {
        ok: false,
        error: formatZodError(error, "request body"),
        issues: error.issues,
      },
      { status: 400 }
    );
  }

  if (error instanceof CmsNotFoundError) {
    return adminJson(request, { ok: false, error: error.message }, { status: 404 });
  }

  if (error instanceof CmsConflictError) {
    return adminJson(request, { ok: false, error: error.message }, { status: 409 });
  }

  if (error instanceof R2ValidationError) {
    return adminJson(request, { ok: false, error: error.message }, { status: 400 });
  }

  if (error instanceof R2ConfigurationError) {
    return adminJson(request, { ok: false, error: error.message }, { status: 503 });
  }

  console.error("[admin/api] unexpected error:", error);
  const errObj =
    error && typeof error === "object" ? (error as { name?: string; message?: string }) : null;
  const message =
    errObj?.message || (errObj?.name ? `Server error (${errObj.name})` : "Internal server error.");
  if (
    message.includes("MONGODB_URI is not configured") ||
    message.includes("Cloudflare R2 is not configured")
  ) {
    return adminJson(request, { ok: false, error: message }, { status: 503 });
  }

  return adminJson(request, { ok: false, error: message }, { status: 500 });
}

export async function parseJsonBody(
  request: NextRequest
): Promise<{ ok: true; data: unknown } | { ok: false; response: Response }> {
  try {
    const data = await request.json();
    return { ok: true, data };
  } catch {
    return {
      ok: false,
      response: adminJson(request, { ok: false, error: "Invalid JSON body." }, { status: 400 }),
    };
  }
}

export async function runAdminHandler(
  request: NextRequest,
  options: { requireMongo?: boolean },
  handler: () => Promise<Response>
): Promise<Response> {
  const authError = requireAdminAuth(request);
  if (authError) return authError;

  if (options.requireMongo && !isMongoConfigured()) {
    return adminJson(
      request,
      { ok: false, error: "MONGODB_URI is not configured on the server." },
      { status: 503 }
    );
  }

  try {
    return await handler();
  } catch (error) {
    return handleAdminError(request, error);
  }
}

/** Supports either a direct payload/array or `{ items/data, changeNote }`. */
export function unwrapEnvelope(raw: unknown): { payload: unknown; changeNote?: string } {
  if (raw && typeof raw === "object" && !Array.isArray(raw)) {
    const obj = raw as Record<string, unknown>;
    const changeNote =
      typeof obj.changeNote === "string" ? obj.changeNote.trim() || undefined : undefined;
    if ("items" in obj) {
      return { payload: obj.items, changeNote };
    }
    if ("data" in obj) {
      return { payload: obj.data, changeNote };
    }
    if (changeNote !== undefined) {
      const rest = { ...obj };
      delete rest.changeNote;
      return { payload: rest, changeNote };
    }
  }
  return { payload: raw };
}
