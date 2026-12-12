import type { NextRequest } from "next/server";
import { z } from "zod";
import { adminJson, handleAdminOptions } from "@/lib/auth/admin";
import { parseJsonBody, runAdminHandler, unwrapEnvelope } from "@/lib/cms/api-helpers";
import {
  deleteSkillAdmin,
  listSkillsAdmin,
  patchSkillAdmin,
  replaceStackAdmin,
  upsertSkillAdmin,
} from "@/lib/cms/repository";
import { SkillPatchSchema, SkillUpsertSchema, StackListSchema } from "@/lib/schema";

const SkillCollectionPatchSchema = SkillPatchSchema.extend({
  key: z.string().trim().min(1).optional(),
  categoryKey: z
    .string()
    .trim()
    .regex(/^[a-z0-9-]+$/)
    .optional(),
  categoryLabel: z.string().trim().min(1).optional(),
  categoryVisible: z.boolean().optional(),
  categoryOrder: z.number().int().optional(),
}).strict();

export function OPTIONS(request: NextRequest) {
  return handleAdminOptions(request);
}

export async function GET(request: NextRequest) {
  return runAdminHandler(request, {}, async () => {
    const stack = await listSkillsAdmin();
    return adminJson(request, { ok: true, data: stack });
  });
}

export async function PUT(request: NextRequest) {
  return runAdminHandler(request, { requireMongo: true }, async () => {
    const body = await parseJsonBody(request);
    if (!body.ok) return body.response;

    const { payload, changeNote } = unwrapEnvelope(body.data);
    const categories = StackListSchema.parse(payload);
    const updated = await replaceStackAdmin(categories, { changeNote });
    return adminJson(request, { ok: true, data: updated });
  });
}

export async function POST(request: NextRequest) {
  return runAdminHandler(request, { requireMongo: true }, async () => {
    const body = await parseJsonBody(request);
    if (!body.ok) return body.response;

    const parsed = SkillUpsertSchema.parse(body.data);
    const { changeNote, ...skillInput } = parsed;
    const updated = await upsertSkillAdmin(skillInput, { changeNote });
    return adminJson(request, { ok: true, data: updated }, { status: 201 });
  });
}

export async function PATCH(request: NextRequest) {
  return runAdminHandler(request, { requireMongo: true }, async () => {
    const body = await parseJsonBody(request);
    if (!body.ok) return body.response;

    const parsed = SkillCollectionPatchSchema.parse(body.data);
    if (parsed.key) {
      const { changeNote, key, categoryLabel, categoryVisible, categoryOrder, ...skillPatch } =
        parsed;
      void categoryLabel;
      void categoryVisible;
      void categoryOrder;
      const updated = await patchSkillAdmin(key, skillPatch, { changeNote });
      return adminJson(request, { ok: true, data: updated });
    }

    if (parsed.categoryKey) {
      const stack = await listSkillsAdmin();
      const target = stack.find((cat) => cat.key === parsed.categoryKey);
      if (!target) {
        return adminJson(
          request,
          { ok: false, error: `Category "${parsed.categoryKey}" not found.` },
          { status: 404 }
        );
      }
      if (parsed.categoryLabel !== undefined) target.label = parsed.categoryLabel;
      if (parsed.categoryVisible !== undefined) target.visible = parsed.categoryVisible;
      if (parsed.categoryOrder !== undefined) target.order = parsed.categoryOrder;
      stack.sort((a, b) => (a.order ?? 0) - (b.order ?? 0) || a.key.localeCompare(b.key));
      const updated = await replaceStackAdmin(stack, {
        changeNote: parsed.changeNote ?? `Updated category "${parsed.categoryKey}"`,
      });
      return adminJson(request, { ok: true, data: updated });
    }

    return adminJson(
      request,
      { ok: false, error: "Provide either skill key or categoryKey in PATCH body." },
      { status: 400 }
    );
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
      return adminJson(request, { ok: false, error: "Skill key is required." }, { status: 400 });
    }

    const updated = await deleteSkillAdmin(key);
    return adminJson(request, { ok: true, data: updated });
  });
}
