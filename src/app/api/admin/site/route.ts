import type { NextRequest } from "next/server";
import { adminJson, handleAdminOptions } from "@/lib/auth/admin";
import { parseJsonBody, runAdminHandler } from "@/lib/cms/api-helpers";
import { getSiteSettingsAdmin, updateSiteSettingsAdmin } from "@/lib/cms/repository";
import { SiteSettingsPatchSchema } from "@/lib/schema";

export function OPTIONS(request: NextRequest) {
  return handleAdminOptions(request);
}

export async function GET(request: NextRequest) {
  return runAdminHandler(request, {}, async () => {
    const settings = await getSiteSettingsAdmin();
    return adminJson(request, { ok: true, data: settings });
  });
}

async function handleSiteUpdate(request: NextRequest) {
  return runAdminHandler(request, { requireMongo: true }, async () => {
    const body = await parseJsonBody(request);
    if (!body.ok) return body.response;

    const parsed = SiteSettingsPatchSchema.parse(body.data);
    const { changeNote, ...patch } = parsed;
    const updated = await updateSiteSettingsAdmin(patch, { changeNote });
    return adminJson(request, { ok: true, data: updated });
  });
}

export async function PUT(request: NextRequest) {
  return handleSiteUpdate(request);
}

export async function PATCH(request: NextRequest) {
  return handleSiteUpdate(request);
}
