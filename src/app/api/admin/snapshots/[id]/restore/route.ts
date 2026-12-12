import type { NextRequest } from "next/server";
import { adminJson, handleAdminOptions } from "@/lib/auth/admin";
import { runAdminHandler } from "@/lib/cms/api-helpers";
import { restoreSiteSnapshotById } from "@/lib/cms/repository";

export function OPTIONS(request: NextRequest) {
  return handleAdminOptions(request);
}

export async function POST(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  return runAdminHandler(request, { requireMongo: true }, async () => {
    const { id } = await context.params;
    const restored = await restoreSiteSnapshotById(id);
    return adminJson(request, { ok: true, data: restored });
  });
}
