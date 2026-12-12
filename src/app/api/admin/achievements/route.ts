import type { NextRequest } from "next/server";
import { adminJson, handleAdminOptions } from "@/lib/auth/admin";
import { parseJsonBody, runAdminHandler, unwrapEnvelope } from "@/lib/cms/api-helpers";
import {
  deleteAchievementAdmin,
  listAchievementsAdmin,
  replaceAchievementsAdmin,
  upsertAchievementAdmin,
} from "@/lib/cms/repository";
import { AchievementListSchema, AchievementSchema } from "@/lib/schema";

export function OPTIONS(request: NextRequest) {
  return handleAdminOptions(request);
}

export async function GET(request: NextRequest) {
  return runAdminHandler(request, {}, async () => {
    const items = await listAchievementsAdmin();
    return adminJson(request, { ok: true, data: items });
  });
}

export async function PUT(request: NextRequest) {
  return runAdminHandler(request, { requireMongo: true }, async () => {
    const body = await parseJsonBody(request);
    if (!body.ok) return body.response;

    const { payload, changeNote } = unwrapEnvelope(body.data);
    const items = AchievementListSchema.parse(payload);
    const updated = await replaceAchievementsAdmin(items, { changeNote });
    return adminJson(request, { ok: true, data: updated });
  });
}

export async function POST(request: NextRequest) {
  return runAdminHandler(request, { requireMongo: true }, async () => {
    const body = await parseJsonBody(request);
    if (!body.ok) return body.response;

    const { payload, changeNote } = unwrapEnvelope(body.data);
    const item = AchievementSchema.parse(payload);
    const updated = await upsertAchievementAdmin(item, changeNote ? { changeNote } : undefined);
    return adminJson(request, { ok: true, data: updated }, { status: 201 });
  });
}

export async function DELETE(request: NextRequest) {
  return runAdminHandler(request, { requireMongo: true }, async () => {
    let slug = request.nextUrl.searchParams.get("slug")?.trim() ?? "";
    if (!slug) {
      const body = await parseJsonBody(request);
      if (body.ok && body.data && typeof body.data === "object" && "slug" in body.data) {
        slug = String((body.data as { slug?: unknown }).slug ?? "").trim();
      }
    }

    if (!slug) {
      return adminJson(
        request,
        { ok: false, error: "Achievement slug is required." },
        { status: 400 }
      );
    }

    const updated = await deleteAchievementAdmin(slug);
    return adminJson(request, { ok: true, data: updated });
  });
}
