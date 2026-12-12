import type { NextRequest } from "next/server";
import { adminJson, handleAdminOptions } from "@/lib/auth/admin";
import { parseJsonBody, runAdminHandler, unwrapEnvelope } from "@/lib/cms/api-helpers";
import {
  deleteExperienceAdmin,
  listExperiencesAdmin,
  replaceExperiencesAdmin,
  upsertExperienceAdmin,
} from "@/lib/cms/repository";
import { ExperienceListSchema, ExperienceSchema } from "@/lib/schema";

export function OPTIONS(request: NextRequest) {
  return handleAdminOptions(request);
}

export async function GET(request: NextRequest) {
  return runAdminHandler(request, {}, async () => {
    const items = await listExperiencesAdmin();
    return adminJson(request, { ok: true, data: items });
  });
}

export async function PUT(request: NextRequest) {
  return runAdminHandler(request, { requireMongo: true }, async () => {
    const body = await parseJsonBody(request);
    if (!body.ok) return body.response;

    const { payload, changeNote } = unwrapEnvelope(body.data);
    const items = ExperienceListSchema.parse(payload);
    const updated = await replaceExperiencesAdmin(items, { changeNote });
    return adminJson(request, { ok: true, data: updated });
  });
}

export async function POST(request: NextRequest) {
  return runAdminHandler(request, { requireMongo: true }, async () => {
    const body = await parseJsonBody(request);
    if (!body.ok) return body.response;

    const { payload, changeNote } = unwrapEnvelope(body.data);
    const item = ExperienceSchema.parse(payload);
    const updated = await upsertExperienceAdmin(item, changeNote ? { changeNote } : undefined);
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
        { ok: false, error: "Experience slug is required." },
        { status: 400 }
      );
    }

    const updated = await deleteExperienceAdmin(slug);
    return adminJson(request, { ok: true, data: updated });
  });
}
