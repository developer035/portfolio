import {
  HeadObjectCommand,
  ListObjectsV2Command,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import type { MediaSlot } from "@/lib/types";

export interface R2Config {
  accountId: string;
  accessKeyId: string;
  secretAccessKey: string;
  bucket: string;
  publicUrl: string;
}

export interface R2UploadParams {
  buffer: Buffer;
  filename: string;
  slot: MediaSlot;
  entityKey?: string;
  mimeType?: string;
}

export interface R2UploadResult {
  bucket: string;
  folder: string;
  objectKey: string;
  url: string;
  etag?: string;
  resourceType: "image" | "pdf" | "video" | "other";
  mimeType: string;
  format: string;
  width?: number;
  height?: number;
  bytes: number;
  originalFilename: string;
}

export class R2ConfigurationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "R2ConfigurationError";
  }
}

export class R2ValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "R2ValidationError";
  }
}

const MIME_BY_EXT: Record<string, string> = {
  pdf: "application/pdf",
  webp: "image/webp",
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  gif: "image/gif",
  avif: "image/avif",
  svg: "image/svg+xml",
  mp4: "video/mp4",
  webm: "video/webm",
};

const EXT_BY_MIME: Record<string, string> = {
  "application/pdf": "pdf",
  "image/webp": "webp",
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/gif": "gif",
  "image/avif": "avif",
  "image/svg+xml": "svg",
  "video/mp4": "mp4",
  "video/webm": "webm",
};

interface R2ClientCache {
  signature?: string;
  client?: S3Client;
}

const globalForR2 = globalThis as typeof globalThis & {
  __minimalPortfolioR2?: R2ClientCache;
};

function normalizePublicUrl(raw: string): string {
  const cleaned = raw.trim().replace(/\/+$/, "");
  if (!cleaned) return "";
  if (cleaned.startsWith("https://") || cleaned.startsWith("http://")) {
    return cleaned;
  }
  return `https://${cleaned}`;
}

function resolveR2Endpoint(rawAccountId: string): string {
  const cleaned = rawAccountId.trim().replace(/\/+$/, "");
  if (cleaned.startsWith("https://") || cleaned.startsWith("http://")) {
    try {
      return new URL(cleaned).origin;
    } catch {
      return cleaned;
    }
  }
  if (cleaned.includes(".r2.cloudflarestorage.com")) {
    const host = cleaned.split("/")[0] ?? cleaned;
    return `https://${host}`;
  }
  return `https://${cleaned}.r2.cloudflarestorage.com`;
}

function formatR2SdkError(error: unknown, operation: string): string {
  if (!error || typeof error !== "object") {
    return `R2 ${operation} failed.`;
  }
  const err = error as {
    name?: string;
    Code?: string;
    message?: string;
    $metadata?: { httpStatusCode?: number };
  };
  const code = err.Code || err.name || "Error";
  const status = err.$metadata?.httpStatusCode;
  const detail = err.message || String(error);
  return `R2 ${operation} failed (${code}${status ? ` HTTP ${status}` : ""}): ${detail}`;
}

function getRawR2Config(): R2Config {
  return {
    accountId: process.env.R2_ACCOUNT_ID?.trim() ?? "",
    accessKeyId: process.env.R2_ACCESS_KEY_ID?.trim() ?? "",
    secretAccessKey: process.env.R2_SECRET_ACCESS_KEY?.trim() ?? "",
    bucket: process.env.R2_BUCKET_NAME?.trim() ?? "",
    publicUrl: normalizePublicUrl(process.env.R2_PUBLIC_URL ?? ""),
  };
}

export function isR2Configured(): boolean {
  const cfg = getRawR2Config();
  return Boolean(
    cfg.accountId && cfg.accessKeyId && cfg.secretAccessKey && cfg.bucket && cfg.publicUrl
  );
}

export function getR2Status() {
  const cfg = getRawR2Config();
  return {
    configured: isR2Configured(),
    bucket: cfg.bucket,
    publicUrl: cfg.publicUrl,
  };
}

function getRequiredR2Config(): R2Config {
  const cfg = getRawR2Config();
  if (!cfg.accountId || !cfg.accessKeyId || !cfg.secretAccessKey || !cfg.bucket || !cfg.publicUrl) {
    throw new R2ConfigurationError(
      "Cloudflare R2 is not configured (set R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET_NAME, and R2_PUBLIC_URL)."
    );
  }
  return cfg;
}

function getR2Client(cfg: R2Config): S3Client {
  if (!globalForR2.__minimalPortfolioR2) {
    globalForR2.__minimalPortfolioR2 = {};
  }
  const cache = globalForR2.__minimalPortfolioR2;
  const endpoint = resolveR2Endpoint(cfg.accountId);
  const signature = `${endpoint}:${cfg.accessKeyId}:${cfg.secretAccessKey}`;

  if (!cache.client || cache.signature !== signature) {
    cache.client = new S3Client({
      region: "auto",
      endpoint,
      credentials: {
        accessKeyId: cfg.accessKeyId,
        secretAccessKey: cfg.secretAccessKey,
      },
      requestChecksumCalculation: "WHEN_REQUIRED",
      responseChecksumValidation: "WHEN_REQUIRED",
    });
    cache.signature = signature;
  }

  return cache.client;
}

function sanitizeSegment(input: string): string {
  return (
    input
      .toLowerCase()
      .replace(/[^a-z0-9_-]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 64) || "asset"
  );
}

export function resolveR2Folder(slot: MediaSlot, entityKey?: string): string {
  const cleanEntity = entityKey?.trim() ? sanitizeSegment(entityKey.trim()) : "";

  switch (slot) {
    case "avatar":
      return "profile/avatar";
    case "favicon":
      return "site/favicon";
    case "banner":
      return "profile/banner";
    case "banner_static":
      return "profile/banner-static";
    case "resume":
      return "resume";
    case "project_icon":
      if (!cleanEntity) {
        throw new R2ValidationError(
          'entityKey (project slug) is required when slot is "project_icon".'
        );
      }
      return `projects/${cleanEntity}/icon`;
    case "project_thumbnail":
      if (!cleanEntity) {
        throw new R2ValidationError(
          'entityKey (project slug) is required when slot is "project_thumbnail".'
        );
      }
      return `projects/${cleanEntity}/thumbnail`;
    case "featured_media":
      return `featured/${cleanEntity || "general"}`;
  }
}

export function buildPublicR2Url(objectKey: string): string {
  const cfg = getRequiredR2Config();
  const cleanKey = objectKey.replace(/^\/+/, "");
  const encodedPath = cleanKey
    .split("/")
    .filter(Boolean)
    .map((segment) => encodeURIComponent(segment))
    .join("/");
  return `${cfg.publicUrl}/${encodedPath}`;
}

function inferExtension(filename: string, mimeType?: string, slot?: MediaSlot): string {
  const match = /\.([a-z0-9]+)$/i.exec(filename.trim());
  if (match?.[1]) {
    const lower = match[1].toLowerCase();
    return lower === "jpeg" ? "jpg" : lower;
  }
  if (mimeType) {
    const cleanMime = mimeType.split(";")[0]?.trim().toLowerCase() ?? "";
    if (EXT_BY_MIME[cleanMime]) return EXT_BY_MIME[cleanMime];
  }
  return slot === "resume" ? "pdf" : "png";
}

export function inferMimeTypeFromFile(
  filename: string,
  explicitMimeType?: string,
  slot?: MediaSlot
): string {
  const cleanExplicit = explicitMimeType?.split(";")[0]?.trim().toLowerCase();
  if (cleanExplicit && cleanExplicit !== "application/octet-stream") {
    return cleanExplicit;
  }
  const ext = inferExtension(filename, undefined, slot);
  return MIME_BY_EXT[ext] ?? "application/octet-stream";
}

export function inferResourceType(
  mimeType: string,
  slot?: MediaSlot
): "image" | "pdf" | "video" | "other" {
  const clean = mimeType.toLowerCase();
  if (slot === "resume" || clean === "application/pdf") return "pdf";
  if (clean.startsWith("image/")) return "image";
  if (clean.startsWith("video/")) return "video";
  return "other";
}

function buildVersionedObjectKey(params: {
  slot: MediaSlot;
  entityKey?: string;
  filename: string;
  mimeType?: string;
}) {
  const folder = resolveR2Folder(params.slot, params.entityKey);
  const ext = inferExtension(params.filename, params.mimeType, params.slot);
  const rawBase = params.filename.replace(/\.[^.]+$/, "");
  const cleanBase = sanitizeSegment(rawBase);
  const objectKey = `${folder}/${Date.now()}-${cleanBase}.${ext}`;
  return { folder, objectKey, ext };
}

export async function uploadToR2(params: R2UploadParams): Promise<R2UploadResult> {
  const cfg = getRequiredR2Config();
  const client = getR2Client(cfg);

  let resolvedMimeType = inferMimeTypeFromFile(params.filename, params.mimeType, params.slot);
  let width: number | undefined;
  let height: number | undefined;
  let format = inferExtension(params.filename, resolvedMimeType, params.slot);

  if (resolvedMimeType.startsWith("image/")) {
    try {
      const sharpMod = await import("sharp");
      const meta = await sharpMod.default(params.buffer).metadata();
      if (meta.width && meta.width > 0) width = meta.width;
      if (meta.height && meta.height > 0) height = meta.height;
      if (meta.format) {
        format = meta.format === "jpeg" ? "jpg" : meta.format;
        resolvedMimeType = MIME_BY_EXT[format] ?? resolvedMimeType;
      }
    } catch {
      // Keep filename/MIME fallback when sharp cannot parse non-raster edge formats cleanly.
    }
  }

  const { folder, objectKey } = buildVersionedObjectKey({
    slot: params.slot,
    entityKey: params.entityKey,
    filename: params.filename,
    mimeType: resolvedMimeType,
  });

  const command = new PutObjectCommand({
    Bucket: cfg.bucket,
    Key: objectKey,
    Body: params.buffer,
    ContentType: resolvedMimeType,
    ContentDisposition: "inline",
    CacheControl: "public, max-age=31536000, immutable",
  });

  let result;
  try {
    result = await client.send(command);
  } catch (error) {
    throw new Error(formatR2SdkError(error, "PutObject"));
  }
  const etag = result.ETag ? result.ETag.replace(/^"+|"+$/g, "") : undefined;

  return {
    bucket: cfg.bucket,
    folder,
    objectKey,
    url: buildPublicR2Url(objectKey),
    etag,
    resourceType: inferResourceType(resolvedMimeType, params.slot),
    mimeType: resolvedMimeType,
    format,
    width,
    height,
    bytes: params.buffer.byteLength,
    originalFilename: params.filename,
  };
}

export async function createSignedR2Upload(params: {
  slot: MediaSlot;
  entityKey?: string;
  filename: string;
  contentType?: string;
}) {
  const cfg = getRequiredR2Config();
  const client = getR2Client(cfg);

  const resolvedMimeType = inferMimeTypeFromFile(params.filename, params.contentType, params.slot);
  const { folder, objectKey } = buildVersionedObjectKey({
    slot: params.slot,
    entityKey: params.entityKey,
    filename: params.filename,
    mimeType: resolvedMimeType,
  });

  const cacheControl = "public, max-age=31536000, immutable";
  const contentDisposition = "inline";
  const expiresInSeconds = 300;

  const command = new PutObjectCommand({
    Bucket: cfg.bucket,
    Key: objectKey,
    ContentType: resolvedMimeType,
    ContentDisposition: contentDisposition,
    CacheControl: cacheControl,
  });

  const uploadUrl = await getSignedUrl(client, command, { expiresIn: expiresInSeconds });

  return {
    method: "PUT" as const,
    uploadUrl,
    expiresInSeconds,
    expiresAt: new Date(Date.now() + expiresInSeconds * 1000).toISOString(),
    bucket: cfg.bucket,
    folder,
    objectKey,
    url: buildPublicR2Url(objectKey),
    headers: {
      "Content-Type": resolvedMimeType,
      "Content-Disposition": contentDisposition,
      "Cache-Control": cacheControl,
    },
  };
}

export async function headR2Object(objectKey: string): Promise<{
  bucket: string;
  objectKey: string;
  url: string;
  etag?: string;
  mimeType: string;
  bytes: number;
}> {
  const cfg = getRequiredR2Config();
  const client = getR2Client(cfg);
  const cleanKey = objectKey.replace(/^\/+/, "");

  try {
    const head = await client.send(
      new HeadObjectCommand({
        Bucket: cfg.bucket,
        Key: cleanKey,
      })
    );

    const mimeType =
      head.ContentType?.split(";")[0]?.trim() || inferMimeTypeFromFile(cleanKey, undefined);
    const etag = head.ETag ? head.ETag.replace(/^"+|"+$/g, "") : undefined;

    return {
      bucket: cfg.bucket,
      objectKey: cleanKey,
      url: buildPublicR2Url(cleanKey),
      etag,
      mimeType,
      bytes: typeof head.ContentLength === "number" ? head.ContentLength : 0,
    };
  } catch {
    throw new R2ValidationError(
      `Object "${cleanKey}" does not exist in R2 bucket "${cfg.bucket}".`
    );
  }
}

export async function listR2FolderObjects(prefix?: string) {
  const cfg = getRequiredR2Config();
  const client = getR2Client(cfg);

  const response = await client.send(
    new ListObjectsV2Command({
      Bucket: cfg.bucket,
      Prefix: prefix?.trim() || undefined,
      Delimiter: "/",
      MaxKeys: 200,
    })
  );

  return {
    bucket: cfg.bucket,
    prefix: prefix?.trim() || "",
    folders: (response.CommonPrefixes ?? []).map((p) => p.Prefix ?? "").filter(Boolean),
    objects: (response.Contents ?? []).map((item) => ({
      objectKey: item.Key ?? "",
      bytes: item.Size ?? 0,
      lastModified: item.LastModified?.toISOString(),
      etag: item.ETag ? item.ETag.replace(/^"+|"+$/g, "") : undefined,
      url: item.Key ? buildPublicR2Url(item.Key) : "",
    })),
  };
}
