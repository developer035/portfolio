import type { NextRequest } from "next/server";
import { z } from "zod";
import { adminJson, handleAdminOptions } from "@/lib/auth/admin";
import { parseJsonBody, runAdminHandler, unwrapEnvelope } from "@/lib/cms/api-helpers";
import {
  deleteSocialAdmin,
  listSocialsAdmin,
  replaceSocialsAdmin,
  upsertSocialAdmin,
} from "@/lib/cms/repository";
import { SocialItemSchema, SocialListSchema } from "@/lib/schema";

const SocialPatchBodySchema = z
  .object({
    key: z.string().trim().min(1),
    label: z.string().trim().min(1).optional(),
    url: z.string().trim().optional(),
    icon: z.string().trim().min(1).optional(),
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
    const socials = await listSocialsAdmin();
    return adminJson(request, { ok: true, data: socials });
  });
}

export async function PUT(request: NextRequest) {
  return runAdminHandler(request, { requireMongo: true }, async () => {
    const body = await parseJsonBody(request);
    if (!body.ok) return body.response;

    const { payload, changeNote } = unwrapEnvelope(body.data);
    const items = SocialListSchema.parse(payload).map((item) => ({
      ...item,
      icon: item.icon ?? item.key,
    }));
    const updated = await replaceSocialsAdmin(items, { changeNote });
    return adminJson(request, { ok: true, data: updated });
  });
}

export async function POST(request: NextRequest) {
  return runAdminHandler(request, { requireMongo: true }, async () => {
    const body = await parseJsonBody(request);
    if (!body.ok) return body.response;

    const { payload, changeNote } = unwrapEnvelope(body.data);
    const parsed = SocialItemSchema.parse(payload);
    const updated = await upsertSocialAdmin(
      { ...parsed, icon: parsed.icon ?? parsed.key },
      changeNote ? { changeNote } : undefined
    );
    return adminJson(request, { ok: true, data: updated }, { status: 201 });
  });
}

export async function PATCH(request: NextRequest) {
  return runAdminHandler(request, { requireMongo: true }, async () => {
    const body = await parseJsonBody(request);
    if (!body.ok) return body.response;

    const patch = SocialPatchBodySchema.parse(body.data);
    const current = await listSocialsAdmin();
    const existing = current.find((item) => item.key === patch.key);
    if (!existing) {
      return adminJson(
        request,
        { ok: false, error: `Social link "${patch.key}" not found.` },
        { status: 404 }
      );
    }

    const merged = SocialItemSchema.parse({
      key: existing.key,
      label: patch.label ?? existing.label,
      url: patch.url ?? existing.url,
      icon: patch.icon ?? existing.icon,
      order: patch.order ?? existing.order,
      visible: patch.visible ?? existing.visible ?? !existing.hidden,
    });

    const updated = await upsertSocialAdmin(
      { ...merged, icon: merged.icon ?? merged.key },
      patch.changeNote ? { changeNote: patch.changeNote } : undefined
    );
    return adminJson(request, { ok: true, data: updated });
  });
}

export async function DELETE(request: NextRequest) {
  return runAdminHandler(request, { requireMongo: true }, async () => {
    let key = request.nextUrl.searchParams.get("key")?.trim() ?? "";
    if (!key) {
      const body = await parseJsonBody(request);
      if (body.ok && body.data && typeof body.data === "object" && "key" in body.data) {
        key = String((body.data as { key?: unknown }).key ?? "").trim();
      }
    }

    if (!key) {
      return adminJson(request, { ok: false, error: "Social key is required." }, { status: 400 });
    }

    const updated = await deleteSocialAdmin(key);
    return adminJson(request, { ok: true, data: updated });
  });
}
