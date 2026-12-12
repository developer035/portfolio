import type { NextRequest } from "next/server";
import { z } from "zod";
import { adminJson, handleAdminOptions } from "@/lib/auth/admin";
import { parseJsonBody, runAdminHandler, unwrapEnvelope } from "@/lib/cms/api-helpers";
import {
  deleteFeaturedItemAdmin,
  listFeaturedItemsAdmin,
  replaceFeaturedItemsAdmin,
  upsertFeaturedItemAdmin,
} from "@/lib/cms/repository";
import { FeaturedItemSchema, FeaturedListSchema } from "@/lib/schema";

const FeaturedPatchBodySchema = z
  .object({
    slug: z.string().trim().min(1),
    title: z.string().trim().min(1).optional(),
    subtitle: z.string().trim().optional(),
    summary: z.string().trim().optional(),
    url: z.string().trim().optional(),
    embedUrl: z.string().trim().optional(),
    thumbnail: z.string().trim().optional(),
    thumbnailAssetId: z.string().trim().optional(),
    tags: z.array(z.string().trim().min(1)).optional(),
    order: z.number().int().optional(),
    visible: z.boolean().optional(),
    changeNote: z.string().trim().max(240).optional(),
  })
  .strict();

export function OPTIONS(request: NextRequest) {
  return handleAdminOptions(request);
}

export async function GET(request: NextRequest) {
  return runAdminHandler(request, {}, async () => {
    const items = await listFeaturedItemsAdmin();
    return adminJson(request, { ok: true, data: items });
  });
}

export async function PUT(request: NextRequest) {
  return runAdminHandler(request, { requireMongo: true }, async () => {
    const body = await parseJsonBody(request);
    if (!body.ok) return body.response;

    const { payload, changeNote } = unwrapEnvelope(body.data);
    const items = FeaturedListSchema.parse(payload);
    const updated = await replaceFeaturedItemsAdmin(items, { changeNote });
    return adminJson(request, { ok: true, data: updated });
  });
}

export async function POST(request: NextRequest) {
  return runAdminHandler(request, { requireMongo: true }, async () => {
    const body = await parseJsonBody(request);
    if (!body.ok) return body.response;

    const { payload, changeNote } = unwrapEnvelope(body.data);
    const item = FeaturedItemSchema.parse(payload);
    const updated = await upsertFeaturedItemAdmin(item, changeNote ? { changeNote } : undefined);
    return adminJson(request, { ok: true, data: updated }, { status: 201 });
  });
}

export async function PATCH(request: NextRequest) {
  return runAdminHandler(request, { requireMongo: true }, async () => {
    const body = await parseJsonBody(request);
    if (!body.ok) return body.response;

    const patch = FeaturedPatchBodySchema.parse(body.data);
    const list = await listFeaturedItemsAdmin();
    const existing = list.find((entry) => entry.slug === patch.slug);
    if (!existing) {
      return adminJson(
        request,
        { ok: false, error: `Featured item "${patch.slug}" not found.` },
        { status: 404 }
      );
    }

    const { changeNote, ...fields } = patch;
    const merged = FeaturedItemSchema.parse({
      ...existing,
      ...fields,
      slug: existing.slug,
      kind: existing.kind,
    });

    const updated = await upsertFeaturedItemAdmin(merged, changeNote ? { changeNote } : undefined);
    return adminJson(request, { ok: true, data: updated });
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
        { ok: false, error: "Featured slug is required." },
        { status: 400 }
      );
    }

    const updated = await deleteFeaturedItemAdmin(slug);
    return adminJson(request, { ok: true, data: updated });
  });
}
