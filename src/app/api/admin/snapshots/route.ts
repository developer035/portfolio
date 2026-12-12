import type { NextRequest } from "next/server";
import { adminJson, handleAdminOptions } from "@/lib/auth/admin";
import { parseJsonBody, runAdminHandler } from "@/lib/cms/api-helpers";
import { createSiteSnapshot } from "@/lib/cms/repository";
import { listSiteSnapshots } from "@/lib/cms/revisions";
import { SiteSnapshotCreateSchema } from "@/lib/schema";

export function OPTIONS(request: NextRequest) {
  return handleAdminOptions(request);
}

export async function GET(request: NextRequest) {
  return runAdminHandler(request, {}, async () => {
    const limitParam = Number(request.nextUrl.searchParams.get("limit") ?? "30");
    const snapshots = await listSiteSnapshots(Number.isFinite(limitParam) ? limitParam : 30);
    return adminJson(request, { ok: true, data: snapshots });
  });
}

export async function POST(request: NextRequest) {
  return runAdminHandler(request, { requireMongo: true }, async () => {
    const body = await parseJsonBody(request);
    if (!body.ok) return body.response;

    const parsed = SiteSnapshotCreateSchema.parse(body.data);
    const created = await createSiteSnapshot(parsed.label, parsed.note);
    return adminJson(request, { ok: true, data: created }, { status: 201 });
  });
}
