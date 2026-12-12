import type { NextRequest } from "next/server";
import { adminJson, handleAdminOptions } from "@/lib/auth/admin";
import { runAdminHandler } from "@/lib/cms/api-helpers";
import { activateMediaAsset, registerMediaAsset } from "@/lib/cms/repository";
import { isR2Configured, uploadToR2 } from "@/lib/media/r2";
import { MediaSlotSchema } from "@/lib/schema";

const MAX_UPLOAD_BYTES = 15 * 1024 * 1024;

export function OPTIONS(request: NextRequest) {
  return handleAdminOptions(request);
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

    let formData: FormData;
    try {
      formData = await request.formData();
    } catch {
      return adminJson(
        request,
        { ok: false, error: "Expected multipart/form-data payload." },
        { status: 400 }
      );
    }

    const fileEntry = formData.get("file");
    if (
      !fileEntry ||
      typeof fileEntry !== "object" ||
      !("arrayBuffer" in fileEntry) ||
      typeof fileEntry.arrayBuffer !== "function"
    ) {
      return adminJson(
        request,
        { ok: false, error: "Missing 'file' field in form data." },
        { status: 400 }
      );
    }

    const uploadedBlob = fileEntry as File;
    if (uploadedBlob.size === 0 || uploadedBlob.size > MAX_UPLOAD_BYTES) {
      return adminJson(
        request,
        { ok: false, error: "File must be non-empty and under 15 MB." },
        { status: 400 }
      );
    }

    const rawSlot = String(formData.get("slot") ?? "").trim();
    const slot = MediaSlotSchema.parse(rawSlot);
    const entityKey = String(formData.get("entityKey") ?? "").trim() || undefined;
    const label = String(formData.get("label") ?? "").trim() || undefined;
    const activateRaw = String(formData.get("activate") ?? "true")
      .trim()
      .toLowerCase();
    const shouldActivate = activateRaw !== "false" && activateRaw !== "0";

    const arrayBuffer = await uploadedBlob.arrayBuffer();
    const uploaded = await uploadToR2({
      buffer: Buffer.from(arrayBuffer),
      filename: uploadedBlob.name || `${slot}.bin`,
      slot,
      entityKey,
      mimeType: uploadedBlob.type || undefined,
    });

    const saved = await registerMediaAsset({
      slot,
      entityKey,
      folder: uploaded.folder,
      objectKey: uploaded.objectKey,
      bucket: uploaded.bucket,
      etag: uploaded.etag,
      url: uploaded.url,
      resourceType: uploaded.resourceType,
      mimeType: uploaded.mimeType,
      format: uploaded.format,
      width: uploaded.width,
      height: uploaded.height,
      bytes: uploaded.bytes,
      originalFilename: uploaded.originalFilename,
      label,
    });

    let updatedTarget: string | undefined;
    if (shouldActivate) {
      const activation = await activateMediaAsset(saved.id, { entityKey });
      updatedTarget = activation.updatedTarget;
    }

    return adminJson(
      request,
      {
        ok: true,
        data: saved,
        activated: shouldActivate,
        ...(updatedTarget ? { updatedTarget } : {}),
      },
      { status: 201 }
    );
  });
}
