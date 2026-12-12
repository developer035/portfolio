"use client";

import {
  ArrowUpRight,
  CheckCircle2,
  FileText,
  FolderOpen,
  History,
  RefreshCw,
  Upload,
} from "lucide-react";
import Image from "next/image";
import { useState, type FormEvent } from "react";
import {
  adminFetch,
  adminPostRaw,
  formatBytes,
  formatTimestamp,
  type AdminNotifyFn,
} from "@/components/admin/admin-client";
import {
  ADMIN_BTN_PRIMARY,
  ADMIN_BTN_SECONDARY,
  AdminCard,
  AdminField,
  AdminInput,
  AdminSectionHeader,
  AdminSelect,
} from "@/components/admin/AdminPrimitives";
import type {
  FeaturedItemConfig,
  MediaAssetRecord,
  MediaSlot,
  Project,
  SiteSettingsData,
} from "@/lib/types";

interface R2BucketListing {
  bucket: string;
  prefix: string;
  folders: string[];
  objects: Array<{
    objectKey: string;
    bytes: number;
    lastModified?: string;
    etag?: string;
    url: string;
  }>;
}

const SLOT_OPTIONS: Array<{ value: MediaSlot; label: string; folderHint: string }> = [
  { value: "avatar", label: "Profile Avatar", folderHint: "profile/avatar/" },
  { value: "favicon", label: "Browser Tab Icon", folderHint: "site/favicon/" },
  { value: "banner", label: "Profile Banner", folderHint: "profile/banner/" },
  {
    value: "banner_static",
    label: "Banner (Static Fallback)",
    folderHint: "profile/banner-static/",
  },
  { value: "resume", label: "Resume PDF", folderHint: "resume/" },
  { value: "project_icon", label: "Project Icon", folderHint: "projects/<slug>/icon/" },
  {
    value: "project_thumbnail",
    label: "Project Thumbnail",
    folderHint: "projects/<slug>/thumbnail/",
  },
  { value: "featured_media", label: "Featured Cover Image", folderHint: "featured/<slug>/" },
];

interface MediaVaultPanelProps {
  mediaAssets: MediaAssetRecord[];
  siteSettings: SiteSettingsData;
  projects: Project[];
  featuredItems: FeaturedItemConfig[];
  mongoConfigured: boolean;
  r2Configured: boolean;
  r2Bucket: string;
  onMediaUploaded: (asset: MediaAssetRecord, activated: boolean) => void;
  onRefreshAll: () => Promise<void>;
  notify: AdminNotifyFn;
}

export function MediaVaultPanel({
  mediaAssets,
  siteSettings,
  projects,
  featuredItems,
  mongoConfigured,
  r2Configured,
  r2Bucket,
  onMediaUploaded,
  onRefreshAll,
  notify,
}: MediaVaultPanelProps) {
  const [slot, setSlot] = useState<MediaSlot>("avatar");
  const [entityKey, setEntityKey] = useState("");
  const [label, setLabel] = useState("");
  const [activateOnUpload, setActivateOnUpload] = useState(true);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [activatingId, setActivatingId] = useState<string | null>(null);

  const [r2Prefix, setR2Prefix] = useState("");
  const [r2Listing, setR2Listing] = useState<R2BucketListing | null>(null);
  const [loadingR2, setLoadingR2] = useState(false);

  const needsProject = slot === "project_icon" || slot === "project_thumbnail";
  const isFeatured = slot === "featured_media";
  const effectiveEntityKey = needsProject || isFeatured ? entityKey.trim() : "";

  const slotAssets = mediaAssets.filter((item) => {
    if (item.slot !== slot) return false;
    if ((needsProject || isFeatured) && effectiveEntityKey) {
      return item.entityKey === effectiveEntityKey;
    }
    return true;
  });

  function resolveCurrentActiveUrl(): string {
    switch (slot) {
      case "avatar":
        return siteSettings.media.avatarUrl;
      case "favicon":
        return siteSettings.media.faviconUrl;
      case "banner":
        return siteSettings.media.bannerUrl;
      case "banner_static":
        return siteSettings.media.bannerStaticUrl;
      case "resume":
        return siteSettings.media.resumeUrl;
      case "project_icon":
        return projects.find((p) => p.slug === effectiveEntityKey)?.icon ?? "";
      case "project_thumbnail":
        return projects.find((p) => p.slug === effectiveEntityKey)?.thumbnail ?? "";
      case "featured_media":
        return featuredItems.find((f) => f.slug === effectiveEntityKey)?.thumbnail ?? "";
    }
  }

  const activeUrl = resolveCurrentActiveUrl();
  const activeSlotMeta = SLOT_OPTIONS.find((opt) => opt.value === slot);

  async function handleUpload(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedFile || uploading) return;
    if (needsProject && !effectiveEntityKey) {
      notify("Select a target project slug first.", "error");
      return;
    }

    setUploading(true);
    setUploadError(null);
    try {
      const formData = new FormData();
      formData.append("file", selectedFile);
      formData.append("slot", slot);
      if (effectiveEntityKey) formData.append("entityKey", effectiveEntityKey);
      if (label.trim()) formData.append("label", label.trim());
      formData.append("activate", activateOnUpload ? "true" : "false");

      const asset = await adminPostRaw<MediaAssetRecord>("/api/admin/media/upload", formData);
      setSelectedFile(null);
      setLabel("");
      onMediaUploaded(asset, activateOnUpload);
      await onRefreshAll();
      notify(`Uploaded ${asset.objectKey} (v${asset.version}) to Cloudflare R2.`);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Upload failed.";
      setUploadError(message);
      notify(message, "error");
    } finally {
      setUploading(false);
    }
  }

  async function handleActivate(asset: MediaAssetRecord) {
    if (activatingId) return;
    setActivatingId(asset.id);
    try {
      await adminPostRaw(`/api/admin/media/${asset.id}/activate`, {
        ...(asset.entityKey ? { entityKey: asset.entityKey } : {}),
      });
      onMediaUploaded(asset, true);
      await onRefreshAll();
      notify(`Activated v${asset.version} (${asset.objectKey}) on live portfolio.`);
    } catch (error) {
      notify(error instanceof Error ? error.message : "Failed to activate media.", "error");
    } finally {
      setActivatingId(null);
    }
  }

  async function browseR2Folder(prefix: string) {
    if (!r2Configured || loadingR2) return;
    setLoadingR2(true);
    try {
      const query = prefix ? `?source=r2&prefix=${encodeURIComponent(prefix)}` : "?source=r2";
      const data = await adminFetch<R2BucketListing>(`/api/admin/media${query}`);
      setR2Prefix(prefix);
      setR2Listing(data);
    } catch (error) {
      notify(error instanceof Error ? error.message : "Failed to browse R2 bucket.", "error");
    } finally {
      setLoadingR2(false);
    }
  }

  return (
    <div className="space-y-6">
      <AdminSectionHeader
        title="Cloudflare R2 Media Vault & Version History"
        description={`Uploads store immutable versioned objects into structured folders${r2Bucket ? ` inside bucket "${r2Bucket}"` : ""}. Older versions remain selectable for 1-click rollback.`}
      />

      {!r2Configured ? (
        <div className="border border-amber-500/40 bg-amber-500/10 p-3 font-body text-xs text-[var(--text)]">
          Cloudflare R2 env vars (<code className="font-chip">R2_ACCOUNT_ID</code>,{" "}
          <code className="font-chip">R2_ACCESS_KEY_ID</code>,{" "}
          <code className="font-chip">R2_SECRET_ACCESS_KEY</code>,{" "}
          <code className="font-chip">R2_BUCKET_NAME</code>,{" "}
          <code className="font-chip">R2_PUBLIC_URL</code>) are not configured yet.
        </div>
      ) : null}

      <div className="flex flex-wrap gap-1.5 border-b border-[var(--divider)] pb-4">
        {SLOT_OPTIONS.map((opt) => (
          <button
            key={opt.value}
            type="button"
            onClick={() => {
              setSlot(opt.value);
              if (opt.value === "project_icon" || opt.value === "project_thumbnail") {
                setEntityKey(projects[0]?.slug ?? "");
              } else if (opt.value === "featured_media") {
                setEntityKey(featuredItems[0]?.slug ?? "general");
              } else {
                setEntityKey("");
              }
            }}
            className={`cursor-pointer border px-3 py-1.5 font-heading text-xs font-medium transition-colors ${
              slot === opt.value
                ? "border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-fg)]"
                : "border-[var(--divider)] bg-[var(--bg-subtle)] text-[var(--text-muted)] hover:text-[var(--text)]"
            }`}
          >
            {opt.label}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <AdminCard
          title={`Upload to ${activeSlotMeta?.label ?? slot}`}
          subtitle={`Target R2 folder: ${activeSlotMeta?.folderHint}`}
        >
          <form onSubmit={handleUpload} className="space-y-4">
            {needsProject ? (
              <AdminField label="Project Slug" htmlFor="media-project-entity">
                <AdminSelect
                  id="media-project-entity"
                  value={entityKey}
                  onChange={(e) => setEntityKey(e.target.value)}
                  required
                >
                  <option value="" disabled>
                    Select a project...
                  </option>
                  {projects.map((p) => (
                    <option key={p.slug} value={p.slug}>
                      {p.name} ({p.slug})
                    </option>
                  ))}
                </AdminSelect>
              </AdminField>
            ) : null}

            {isFeatured ? (
              <AdminField
                label="Featured Item Slug"
                htmlFor="media-featured-entity"
                hint="Groups into featured/<slug>/"
              >
                <AdminInput
                  id="media-featured-entity"
                  value={entityKey}
                  onChange={(e) => setEntityKey(e.target.value)}
                  placeholder="general or featured slug"
                />
              </AdminField>
            ) : null}

            <AdminField
              label={slot === "resume" ? "Choose PDF File" : "Choose Image File"}
              htmlFor="media-file-input"
              hint="Max 15 MB"
            >
              <input
                id="media-file-input"
                type="file"
                accept={
                  slot === "resume"
                    ? "application/pdf,.pdf"
                    : "image/png,image/jpeg,image/webp,image/gif,image/avif,image/svg+xml"
                }
                onChange={(e) => setSelectedFile(e.target.files?.[0] ?? null)}
                className="block w-full cursor-pointer border border-dashed border-[var(--divider)] bg-[var(--bg)] px-3 py-3 font-body text-xs text-[var(--text-muted)] file:mr-3 file:cursor-pointer file:border-0 file:bg-[var(--chip)] file:px-3 file:py-1.5 file:font-heading file:text-xs file:font-medium file:text-[var(--text)]"
              />
            </AdminField>

            <AdminField label="Version Label (Optional)" htmlFor="media-version-label">
              <AdminInput
                id="media-version-label"
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                placeholder="e.g. Updated crop, winter resume"
              />
            </AdminField>

            <label className="inline-flex cursor-pointer items-center gap-2 font-heading text-xs font-medium text-[var(--text)]">
              <input
                type="checkbox"
                checked={activateOnUpload}
                onChange={(e) => setActivateOnUpload(e.target.checked)}
                className="h-4 w-4 accent-[var(--accent)]"
              />
              <span>Activate immediately on live portfolio after upload</span>
            </label>

            {uploadError ? (
              <p
                role="alert"
                className="border border-red-500/40 bg-red-500/10 px-3 py-2 font-body text-xs text-red-400"
              >
                {uploadError}
              </p>
            ) : null}

            <button
              type="submit"
              disabled={!mongoConfigured || !r2Configured || !selectedFile || uploading}
              className={ADMIN_BTN_PRIMARY}
            >
              <Upload className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{uploading ? "Uploading to R2..." : "Upload Version"}</span>
            </button>
          </form>
        </AdminCard>

        <AdminCard title="Currently Active Asset" subtitle={activeUrl || "Not set"}>
          {activeUrl ? (
            <div className="space-y-3">
              {slot === "resume" ? (
                <div className="flex items-center justify-between border border-[var(--divider)] bg-[var(--bg)] p-4">
                  <div className="flex items-center gap-3">
                    <FileText className="h-6 w-6 text-[var(--accent)]" aria-hidden="true" />
                    <div>
                      <p className="font-heading text-xs font-semibold text-[var(--text)]">
                        Active Resume PDF
                      </p>
                      <p className="max-w-xs truncate font-chip text-[11px] text-[var(--text-muted)]">
                        {activeUrl}
                      </p>
                    </div>
                  </div>
                  <a
                    href={activeUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={ADMIN_BTN_SECONDARY}
                  >
                    <span>Open PDF</span>
                    <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </a>
                </div>
              ) : (
                <div className="relative h-44 w-full overflow-hidden border border-[var(--divider)] bg-[var(--bg)]">
                  <Image
                    src={activeUrl}
                    alt={`${slot} active preview`}
                    fill
                    unoptimized
                    className="object-contain"
                  />
                </div>
              )}
              <p className="break-all font-chip text-[11px] text-[var(--text-muted)]">
                {activeUrl}
              </p>
            </div>
          ) : (
            <p className="font-body text-xs text-[var(--text-inert)]">
              No active asset URL configured for this slot yet.
            </p>
          )}
        </AdminCard>
      </div>

      <AdminCard
        title={`Version History (${slotAssets.length})`}
        subtitle="Click Activate to restore any earlier R2 upload instantaneously without re-uploading."
      >
        {slotAssets.length === 0 ? (
          <p className="font-body text-xs text-[var(--text-muted)]">
            No versioned R2 uploads recorded for this slot yet. Upload a file above or run{" "}
            <code className="bg-[var(--chip)] px-1 font-chip">pnpm seed:db</code>.
          </p>
        ) : (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {slotAssets.map((asset) => {
              const isActive = activeUrl === asset.url;
              return (
                <div
                  key={asset.id}
                  className={`flex gap-3 border p-3 ${
                    isActive
                      ? "border-[var(--accent)] bg-[var(--bg)]"
                      : "border-[var(--divider)] bg-[var(--bg)]"
                  }`}
                >
                  <div className="relative flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden border border-[var(--divider)] bg-[var(--bg-subtle)]">
                    {asset.resourceType === "image" ? (
                      <Image
                        src={asset.url}
                        alt={asset.originalFilename}
                        fill
                        unoptimized
                        className="object-cover"
                      />
                    ) : (
                      <FileText className="h-6 w-6 text-[var(--text-muted)]" aria-hidden="true" />
                    )}
                  </div>

                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-heading text-xs font-bold text-[var(--text)]">
                        v{asset.version} · {asset.originalFilename}
                      </span>
                      {isActive ? (
                        <span className="inline-flex items-center gap-1 bg-[var(--accent)] px-1.5 py-0.5 font-chip text-[10px] font-semibold text-[var(--accent-fg)]">
                          <CheckCircle2 className="h-2.5 w-2.5" aria-hidden="true" />
                          ACTIVE
                        </span>
                      ) : null}
                    </div>

                    <p className="truncate font-chip text-[11px] text-[var(--text-muted)]">
                      {asset.objectKey}
                    </p>
                    <p className="font-chip text-[11px] text-[var(--text-inert)]">
                      {formatBytes(asset.bytes)}
                      {asset.width && asset.height
                        ? ` · ${asset.width}×${asset.height}`
                        : ""} · {formatTimestamp(asset.createdAt)}
                    </p>
                    {asset.label ? (
                      <p className="font-body text-xs text-[var(--text-muted)]">{asset.label}</p>
                    ) : null}

                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      {!isActive ? (
                        <button
                          type="button"
                          disabled={!mongoConfigured || activatingId === asset.id}
                          onClick={() => handleActivate(asset)}
                          className={ADMIN_BTN_SECONDARY}
                        >
                          <History className="h-3 w-3" aria-hidden="true" />
                          <span>
                            {activatingId === asset.id ? "Activating..." : "Activate / Roll Back"}
                          </span>
                        </button>
                      ) : null}
                      <a
                        href={asset.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 font-heading text-[11px] text-[var(--link)] hover:underline"
                      >
                        <span>Inspect</span>
                        <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
                      </a>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </AdminCard>

      <AdminCard
        title="R2 Bucket Folder Browser"
        subtitle="Inspect folders and raw objects stored inside Cloudflare R2."
        actions={
          <button
            type="button"
            disabled={!r2Configured || loadingR2}
            onClick={() => browseR2Folder(r2Prefix)}
            className={ADMIN_BTN_SECONDARY}
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{loadingR2 ? "Loading..." : r2Listing ? "Refresh R2" : "Browse R2 Folders"}</span>
          </button>
        }
      >
        {r2Listing ? (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2 font-chip text-xs text-[var(--text-muted)]">
              <button
                type="button"
                onClick={() => browseR2Folder("")}
                className="cursor-pointer text-[var(--link)] hover:underline"
              >
                {r2Listing.bucket}/
              </button>
              {r2Prefix ? <span>{r2Prefix}</span> : null}
            </div>

            {r2Listing.folders.length > 0 ? (
              <div className="flex flex-wrap gap-2">
                {r2Listing.folders.map((folder) => (
                  <button
                    key={folder}
                    type="button"
                    onClick={() => browseR2Folder(folder)}
                    className={ADMIN_BTN_SECONDARY}
                  >
                    <FolderOpen className="h-3.5 w-3.5 text-[var(--accent)]" aria-hidden="true" />
                    <span>{folder}</span>
                  </button>
                ))}
              </div>
            ) : null}

            {r2Listing.objects.length > 0 ? (
              <div className="divide-y divide-[var(--divider)] border border-[var(--divider)] bg-[var(--bg)]">
                {r2Listing.objects.map((obj) => (
                  <div
                    key={obj.objectKey}
                    className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-xs"
                  >
                    <span className="truncate font-chip text-[var(--text)]">{obj.objectKey}</span>
                    <div className="flex items-center gap-3 font-chip text-[11px] text-[var(--text-muted)]">
                      <span>{formatBytes(obj.bytes)}</span>
                      <a
                        href={obj.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[var(--link)] hover:underline"
                      >
                        Open ↗
                      </a>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="font-body text-xs text-[var(--text-inert)]">
                No direct objects at this prefix level.
              </p>
            )}
          </div>
        ) : (
          <p className="font-body text-xs text-[var(--text-muted)]">
            Click &ldquo;Browse R2 Folders&rdquo; to list folders (`profile/`, `resume/`,
            `projects/`, `featured/`) directly from Cloudflare R2.
          </p>
        )}
      </AdminCard>
    </div>
  );
}
