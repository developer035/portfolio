import type { NextRequest } from "next/server";
import { adminJson, handleAdminOptions } from "@/lib/auth/admin";
import { parseJsonBody, runAdminHandler } from "@/lib/cms/api-helpers";
import { deleteSkillAdmin, patchSkillAdmin } from "@/lib/cms/repository";
import { SkillPatchSchema } from "@/lib/schema";

export function OPTIONS(request: NextRequest) {
  return handleAdminOptions(request);
}

export async function PATCH(request: NextRequest, context: { params: Promise<{ key: string }> }) {
  return runAdminHandler(request, { requireMongo: true }, async () => {
    const { key } = await context.params;
    const body = await parseJsonBody(request);
    if (!body.ok) return body.response;

    const parsed = SkillPatchSchema.parse(body.data);
    const { changeNote, ...patch } = parsed;
    const updated = await patchSkillAdmin(key, patch, { changeNote });
    return adminJson(request, { ok: true, data: updated });
  });
}

export async function DELETE(request: NextRequest, context: { params: Promise<{ key: string }> }) {
  return runAdminHandler(request, { requireMongo: true }, async () => {
    const { key } = await context.params;
    const updated = await deleteSkillAdmin(key);
    return adminJson(request, { ok: true, data: updated });
  });
}
