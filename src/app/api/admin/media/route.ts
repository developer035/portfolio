import type { NextRequest } from "next/server";
import { adminJson, handleAdminOptions } from "@/lib/auth/admin";
import { parseJsonBody, runAdminHandler } from "@/lib/cms/api-helpers";
import { activateMediaAsset, listMediaAssets, registerMediaAsset } from "@/lib/cms/repository";
import {
  headR2Object,
  inferResourceType,
  isR2Configured,
  listR2FolderObjects,
  resolveR2Folder,
} from "@/lib/media/r2";
import { MediaSlotSchema, RegisterR2MediaSchema } from "@/lib/schema";

export function OPTIONS(request: NextRequest) {
  return handleAdminOptions(request);
}

export async function GET(request: NextRequest) {
  return runAdminHandler(request, {}, async () => {
    const source = request.nextUrl.searchParams.get("source")?.trim();
    if (source === "r2") {
      const prefix = request.nextUrl.searchParams.get("prefix")?.trim() || undefined;
      const listing = await listR2FolderObjects(prefix);
      return adminJson(request, { ok: true, data: listing });
    }

    const slotParam = request.nextUrl.searchParams.get("slot")?.trim();
    const entityKey = request.nextUrl.searchParams.get("entityKey")?.trim() || undefined;
    const folder = request.nextUrl.searchParams.get("folder")?.trim() || undefined;
    const limitParam = Number(request.nextUrl.searchParams.get("limit") ?? "50");

    const slot = slotParam ? MediaSlotSchema.parse(slotParam) : undefined;
    const assets = await listMediaAssets({
      slot,
      entityKey,
      folder,
      limit: Number.isFinite(limitParam) ? limitParam : 50,
    });
    return adminJson(request, { ok: true, data: assets });
  });
}

export async function POST(request: NextRequest) {
  return runAdminHandler(request, { requireMongo: true }, async () => {
    if (!isR2Configured()) {
      return adminJson(
        request,
        { ok: false, error: "Cloudflare R2 is not configured on the server." },
        { status: 503 }
      );
    }

    const body = await parseJsonBody(request);
    if (!body.ok) return body.response;

    const parsed = RegisterR2MediaSchema.parse(body.data);
    const expectedFolder = resolveR2Folder(parsed.slot, parsed.entityKey);
    const cleanKey = parsed.objectKey.replace(/^\/+/, "");

    if (!cleanKey.startsWith(`${expectedFolder}/`)) {
      return adminJson(
        request,
        {
          ok: false,
          error: `objectKey must reside inside folder "${expectedFolder}/".`,
        },
        { status: 400 }
      );
    }

    const head = await headR2Object(cleanKey);
    const formatMatch = /\.([a-z0-9]+)$/i.exec(head.objectKey);
    const format = formatMatch?.[1]?.toLowerCase() ?? "bin";

    const saved = await registerMediaAsset({
      slot: parsed.slot,
      entityKey: parsed.entityKey,
      folder: expectedFolder,
      objectKey: head.objectKey,
      bucket: head.bucket,
      etag: head.etag,
      url: head.url,
      resourceType: inferResourceType(head.mimeType, parsed.slot),
      mimeType: head.mimeType,
      format,
      bytes: head.bytes,
      originalFilename: parsed.originalFilename,
      label: parsed.label,
    });

    let updatedTarget: string | undefined;
    if (parsed.activate) {
      const activation = await activateMediaAsset(saved.id, { entityKey: saved.entityKey });
      updatedTarget = activation.updatedTarget;
    }

    return adminJson(
      request,
      {
        ok: true,
        data: saved,
        activated: parsed.activate,
        ...(updatedTarget ? { updatedTarget } : {}),
      },
      { status: 201 }
    );
  });
}
