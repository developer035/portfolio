import type { NextRequest } from "next/server";
import { z } from "zod";
import { adminJson, handleAdminOptions } from "@/lib/auth/admin";
import { runAdminHandler } from "@/lib/cms/api-helpers";
import { listRevisions } from "@/lib/cms/revisions";

const RevisionScopeSchema = z.enum([
  "site_settings",
  "socials",
  "skills",
  "project",
  "experience",
  "achievement",
  "featured",
]);

export function OPTIONS(request: NextRequest) {
  return handleAdminOptions(request);
}

export async function GET(request: NextRequest) {
  return runAdminHandler(request, {}, async () => {
    const scopeParam = request.nextUrl.searchParams.get("scope")?.trim();
    const entityKey = request.nextUrl.searchParams.get("entityKey")?.trim() || undefined;
    const limitParam = Number(request.nextUrl.searchParams.get("limit") ?? "50");

    const scope = scopeParam ? RevisionScopeSchema.parse(scopeParam) : undefined;
    const revisions = await listRevisions({
      scope,
      entityKey,
      limit: Number.isFinite(limitParam) ? limitParam : 50,
    });
    return adminJson(request, { ok: true, data: revisions });
  });
}
