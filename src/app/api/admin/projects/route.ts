import type { NextRequest } from "next/server";
import { adminJson, handleAdminOptions } from "@/lib/auth/admin";
import { parseJsonBody, runAdminHandler, unwrapEnvelope } from "@/lib/cms/api-helpers";
import { deleteProjectAdmin, listProjectsAdmin, upsertProjectAdmin } from "@/lib/cms/repository";
import { ProjectSchema } from "@/lib/schema";

export function OPTIONS(request: NextRequest) {
  return handleAdminOptions(request);
}

export async function GET(request: NextRequest) {
  return runAdminHandler(request, {}, async () => {
    const projects = await listProjectsAdmin();
    return adminJson(request, { ok: true, data: projects });
  });
}

async function handleUpsert(request: NextRequest, status: number) {
  return runAdminHandler(request, { requireMongo: true }, async () => {
    const body = await parseJsonBody(request);
    if (!body.ok) return body.response;

    const { payload, changeNote } = unwrapEnvelope(body.data);
    const project = ProjectSchema.parse(payload);
    const saved = await upsertProjectAdmin(project, { changeNote });
    return adminJson(request, { ok: true, data: saved }, { status });
  });
}

export async function POST(request: NextRequest) {
  return handleUpsert(request, 201);
}

export async function PUT(request: NextRequest) {
  return handleUpsert(request, 200);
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
      return adminJson(request, { ok: false, error: "Project slug is required." }, { status: 400 });
    }

    await deleteProjectAdmin(slug);
    return adminJson(request, { ok: true, deleted: slug });
  });
}
