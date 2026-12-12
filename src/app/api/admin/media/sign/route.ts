import type { NextRequest } from "next/server";
import { adminJson, handleAdminOptions } from "@/lib/auth/admin";
import { parseJsonBody, runAdminHandler } from "@/lib/cms/api-helpers";
import { createSignedR2Upload, isR2Configured } from "@/lib/media/r2";
import { MediaSignRequestSchema } from "@/lib/schema";

export function OPTIONS(request: NextRequest) {
  return handleAdminOptions(request);
}

export async function POST(request: NextRequest) {
  return runAdminHandler(request, {}, async () => {
    if (!isR2Configured()) {
      return adminJson(
        request,
        { ok: false, error: "Cloudflare R2 is not configured on the server." },
        { status: 503 }
      );
    }

    const body = await parseJsonBody(request);
    if (!body.ok) return body.response;

    const parsed = MediaSignRequestSchema.parse(body.data);
    const signed = await createSignedR2Upload(parsed);
    return adminJson(request, { ok: true, data: signed });
  });
}
