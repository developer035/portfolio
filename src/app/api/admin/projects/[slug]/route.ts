import type { NextRequest } from "next/server";
import { adminJson, handleAdminOptions } from "@/lib/auth/admin";
import { parseJsonBody, runAdminHandler, unwrapEnvelope } from "@/lib/cms/api-helpers";
import { deleteProjectAdmin, getProjectAdmin, upsertProjectAdmin } from "@/lib/cms/repository";
import { ProjectSchema } from "@/lib/schema";

export function OPTIONS(request: NextRequest) {
  return handleAdminOptions(request);
}

export async function GET(request: NextRequest, context: { params: Promise<{ slug: string }> }) {
  return runAdminHandler(request, {}, async () => {
    const { slug } = await context.params;
    const project = await getProjectAdmin(slug);
    if (!project) {
      return adminJson(
        request,
        { ok: false, error: `Project "${slug}" not found.` },
        { status: 404 }
      );
    }
    return adminJson(request, { ok: true, data: project });
  });
}

export async function PUT(request: NextRequest, context: { params: Promise<{ slug: string }> }) {
  return runAdminHandler(request, { requireMongo: true }, async () => {
    const { slug } = await context.params;
    const body = await parseJsonBody(request);
    if (!body.ok) return body.response;

    const { payload, changeNote } = unwrapEnvelope(body.data);
    const candidate =
      payload && typeof payload === "object" && !Array.isArray(payload)
        ? { ...(payload as Record<string, unknown>), slug }
        : payload;
    const project = ProjectSchema.parse(candidate);
    const saved = await upsertProjectAdmin(project, { changeNote });
    return adminJson(request, { ok: true, data: saved });
  });
}

export async function PATCH(request: NextRequest, context: { params: Promise<{ slug: string }> }) {
  return runAdminHandler(request, { requireMongo: true }, async () => {
    const { slug } = await context.params;
    const existing = await getProjectAdmin(slug);
    if (!existing) {
      return adminJson(
        request,
        { ok: false, error: `Project "${slug}" not found.` },
        { status: 404 }
      );
    }

    const body = await parseJsonBody(request);
    if (!body.ok) return body.response;

    const { payload, changeNote } = unwrapEnvelope(body.data);
    if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
      return adminJson(request, { ok: false, error: "Invalid patch object." }, { status: 400 });
    }

    const merged = ProjectSchema.parse({
      ...existing,
      ...(payload as Record<string, unknown>),
      slug,
    });
    const saved = await upsertProjectAdmin(merged, { changeNote });
    return adminJson(request, { ok: true, data: saved });
  });
}

export async function DELETE(request: NextRequest, context: { params: Promise<{ slug: string }> }) {
  return runAdminHandler(request, { requireMongo: true }, async () => {
    const { slug } = await context.params;
    await deleteProjectAdmin(slug);
    return adminJson(request, { ok: true, deleted: slug });
  });
}
