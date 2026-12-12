"use client";

import { ArrowDown, ArrowUp, Plus, Save, Trash2, Upload } from "lucide-react";
import Image from "next/image";
import { useState, type FormEvent } from "react";
import {
  adminFetch,
  adminPostRaw,
  slugifyInput,
  type AdminNotifyFn,
} from "@/components/admin/admin-client";
import {
  ADMIN_BTN_DANGER,
  ADMIN_BTN_PRIMARY,
  ADMIN_BTN_SECONDARY,
  AdminCard,
  AdminField,
  AdminInput,
  AdminSectionHeader,
  AdminSelect,
  FormattedTextField,
} from "@/components/admin/AdminPrimitives";
import type {
  MediaAssetRecord,
  Project,
  ProjectDetailSection,
  ProjectDetails,
  ProjectOtherLink,
  ProjectStatus,
} from "@/lib/types";

interface ProjectsPanelProps {
  projects: Project[];
  mediaAssets: MediaAssetRecord[];
  mongoConfigured: boolean;
  r2Configured: boolean;
  onUpdated: (next: Project[]) => void;
  onMediaAdded: (asset: MediaAssetRecord) => void;
  notify: AdminNotifyFn;
}

function createEmptyProject(order: number): Project {
  return {
    slug: "",
    name: "",
    summary: "",
    icon: "",
    thumbnail: "",
    tech: [],
    links: { live: "", github: "", other: [] },
    featured: false,
    order,
    status: "building",
    year: undefined,
    visible: true,
    details: undefined,
  };
}

function ProjectEditor({
  initialProject,
  isNew,
  mediaAssets,
  mongoConfigured,
  r2Configured,
  onSaved,
  onDeleted,
  onMediaAdded,
  notify,
}: {
  initialProject: Project;
  isNew: boolean;
  mediaAssets: MediaAssetRecord[];
  mongoConfigured: boolean;
  r2Configured: boolean;
  onSaved: (saved: Project) => void;
  onDeleted: (slug: string) => void;
  onMediaAdded: (asset: MediaAssetRecord) => void;
  notify: AdminNotifyFn;
}) {
  const [slug, setSlug] = useState(initialProject.slug);
  const [name, setName] = useState(initialProject.name);
  const [summary, setSummary] = useState(initialProject.summary);
  const [icon, setIcon] = useState(initialProject.icon ?? "");
  const [iconAssetId, setIconAssetId] = useState(initialProject.iconAssetId ?? "");
  const [thumbnail, setThumbnail] = useState(initialProject.thumbnail ?? "");
  const [thumbnailAssetId, setThumbnailAssetId] = useState(initialProject.thumbnailAssetId ?? "");
  const [techInput, setTechInput] = useState(initialProject.tech.join(", "));
  const [liveUrl, setLiveUrl] = useState(initialProject.links?.live ?? "");
  const [githubUrl, setGithubUrl] = useState(initialProject.links?.github ?? "");
  const [otherLinks, setOtherLinks] = useState<ProjectOtherLink[]>(
    initialProject.links?.other ?? []
  );
  const [featured, setFeatured] = useState(initialProject.featured);
  const [order, setOrder] = useState(initialProject.order);
  const [status, setStatus] = useState<ProjectStatus | "">(initialProject.status ?? "");
  const [yearInput, setYearInput] = useState(
    initialProject.year ? String(initialProject.year) : ""
  );
  const [visible, setVisible] = useState(
    initialProject.visible !== false && !initialProject.hidden
  );

  const [hasDetails, setHasDetails] = useState(Boolean(initialProject.details));
  const [tagline, setTagline] = useState(initialProject.details?.tagline ?? "");
  const [role, setRole] = useState(initialProject.details?.role ?? "");
  const [overview, setOverview] = useState(initialProject.details?.overview ?? "");
  const [fullTechInput, setFullTechInput] = useState(
    (initialProject.details?.fullTech ?? []).join(", ")
  );
  const [statusNote, setStatusNote] = useState(initialProject.details?.statusNote ?? "");
  const [sections, setSections] = useState<ProjectDetailSection[]>(
    initialProject.details?.sections ?? []
  );

  const [changeNote, setChangeNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [uploadingSlot, setUploadingSlot] = useState<"project_icon" | "project_thumbnail" | null>(
    null
  );

  const targetSlug = (isNew ? slug.trim() : initialProject.slug) || slugifyInput(name);
  const iconVersions = mediaAssets.filter(
    (m) => m.slot === "project_icon" && m.entityKey === targetSlug
  );
  const thumbVersions = mediaAssets.filter(
    (m) => m.slot === "project_thumbnail" && m.entityKey === targetSlug
  );

  async function handleAssetUpload(
    slotType: "project_icon" | "project_thumbnail",
    file: File | undefined
  ) {
    if (!file || !r2Configured || !mongoConfigured || uploadingSlot) return;
    if (!targetSlug) {
      notify("Enter a valid project slug before uploading project media to R2.", "error");
      return;
    }

    setUploadingSlot(slotType);
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("slot", slotType);
      formData.append("entityKey", targetSlug);
      formData.append("activate", isNew ? "false" : "true");

      const asset = await adminPostRaw<MediaAssetRecord>("/api/admin/media/upload", formData);
      onMediaAdded(asset);

      if (slotType === "project_icon") {
        setIcon(asset.url);
        setIconAssetId(asset.id);
      } else {
        setThumbnail(asset.url);
        setThumbnailAssetId(asset.id);
      }

      notify(
        `Uploaded to R2 (${asset.objectKey}, v${asset.version})${isNew ? " — save project to attach." : " and activated."}`
      );
    } catch (error) {
      notify(error instanceof Error ? error.message : "Upload failed.", "error");
    } finally {
      setUploadingSlot(null);
    }
  }

  function updateSection(idx: number, next: ProjectDetailSection) {
    setSections((prev) => prev.map((sec, i) => (i === idx ? next : sec)));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!mongoConfigured || saving) return;

    const cleanSlug = (isNew ? slug.trim() || slugifyInput(name) : initialProject.slug).trim();
    if (!cleanSlug) {
      notify("Project slug is required.", "error");
      return;
    }

    const tech = techInput
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);

    const parsedOtherLinks = otherLinks
      .filter((l) => l.label.trim() && l.url.trim())
      .map((l) => ({ label: l.label.trim(), url: l.url.trim() }));

    let builtDetails: ProjectDetails | undefined;
    if (hasDetails) {
      if (!overview.trim()) {
        notify("Project popup overview is required when popup details are enabled.", "error");
        return;
      }

      const cleanedSections = sections
        .map((sec) => {
          const cleanBullets = (sec.bullets ?? []).map((b) => b.trim()).filter(Boolean);
          const cleanHighlights = (sec.highlights ?? [])
            .filter((h) => h.title.trim() && h.detail.trim())
            .map((h) => ({ title: h.title.trim(), detail: h.detail.trim() }));
          return {
            heading: sec.heading.trim(),
            ...(sec.body?.trim() ? { body: sec.body.trim() } : {}),
            ...(cleanBullets.length > 0 ? { bullets: cleanBullets } : {}),
            ...(cleanHighlights.length > 0 ? { highlights: cleanHighlights } : {}),
          };
        })
        .filter((sec) => sec.heading.length > 0);

      const cleanFullTech = fullTechInput
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);

      builtDetails = {
        ...(tagline.trim() ? { tagline: tagline.trim() } : {}),
        ...(role.trim() ? { role: role.trim() } : {}),
        overview: overview.trim(),
        ...(cleanedSections.length > 0 ? { sections: cleanedSections } : {}),
        ...(cleanFullTech.length > 0 ? { fullTech: cleanFullTech } : {}),
        ...(statusNote.trim() ? { statusNote: statusNote.trim() } : {}),
      };
    }

    const parsedYear = yearInput.trim() ? Number(yearInput.trim()) : undefined;
    const payload: Project = {
      slug: cleanSlug,
      name: name.trim(),
      summary: summary.trim(),
      ...(icon.trim() ? { icon: icon.trim() } : {}),
      ...(iconAssetId.trim() ? { iconAssetId: iconAssetId.trim() } : {}),
      ...(thumbnail.trim() ? { thumbnail: thumbnail.trim() } : {}),
      ...(thumbnailAssetId.trim() ? { thumbnailAssetId: thumbnailAssetId.trim() } : {}),
      tech,
      links: {
        ...(liveUrl.trim() ? { live: liveUrl.trim() } : { live: "" }),
        ...(githubUrl.trim() ? { github: githubUrl.trim() } : { github: "" }),
        ...(parsedOtherLinks.length > 0 ? { other: parsedOtherLinks } : {}),
      },
      featured,
      order: Number.isFinite(order) ? order : 1,
      ...(status ? { status } : {}),
      ...(parsedYear && Number.isFinite(parsedYear) ? { year: parsedYear } : {}),
      visible,
      ...(builtDetails ? { details: builtDetails } : {}),
    };

    setSaving(true);
    try {
      const endpoint = isNew
        ? "/api/admin/projects"
        : `/api/admin/projects/${encodeURIComponent(cleanSlug)}`;
      const saved = await adminFetch<Project>(endpoint, {
        method: isNew ? "POST" : "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          changeNote.trim() ? { data: payload, changeNote: changeNote.trim() } : payload
        ),
      });
      setChangeNote("");
      onSaved(saved);
      notify(`${isNew ? "Created" : "Saved"} project "${saved.name}" and purged cache.`);
    } catch (error) {
      notify(error instanceof Error ? error.message : "Failed to save project.", "error");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!mongoConfigured || isNew || saving) return;
    setSaving(true);
    try {
      await adminFetch(`/api/admin/projects/${encodeURIComponent(initialProject.slug)}`, {
        method: "DELETE",
      });
      onDeleted(initialProject.slug);
      notify(`Deleted project "${initialProject.slug}".`);
    } catch (error) {
      notify(error instanceof Error ? error.message : "Failed to delete project.", "error");
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <AdminCard
        title={isNew ? "Create New Project" : `Edit Project: ${initialProject.name}`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {!isNew ? (
              confirmDelete ? (
                <>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={handleDelete}
                    className={ADMIN_BTN_DANGER}
                  >
                    Confirm Delete
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(false)}
                    className={ADMIN_BTN_SECONDARY}
                  >
                    Cancel
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  className={ADMIN_BTN_DANGER}
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Delete</span>
                </button>
              )
            ) : null}
            <button
              type="submit"
              disabled={!mongoConfigured || saving}
              className={ADMIN_BTN_PRIMARY}
            >
              <Save className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{saving ? "Saving..." : isNew ? "Create Project" : "Save Project"}</span>
            </button>
          </div>
        }
      >
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <AdminField label="Project Name" htmlFor="proj-name">
            <AdminInput
              id="proj-name"
              value={name}
              onChange={(e) => {
                const val = e.target.value;
                setName(val);
                if (isNew && (!slug || slug === slugifyInput(name))) {
                  setSlug(slugifyInput(val));
                }
              }}
              required
            />
          </AdminField>

          <AdminField label="Slug" htmlFor="proj-slug" hint="lowercase, digits, hyphens">
            <AdminInput
              id="proj-slug"
              value={slug}
              disabled={!isNew}
              onChange={(e) => setSlug(e.target.value)}
              required
            />
          </AdminField>

          <AdminField label="Status" htmlFor="proj-status">
            <AdminSelect
              id="proj-status"
              value={status}
              onChange={(e) => setStatus(e.target.value as ProjectStatus | "")}
            >
              <option value="">None</option>
              <option value="live">live</option>
              <option value="building">building</option>
              <option value="archived">archived</option>
            </AdminSelect>
          </AdminField>

          <div className="grid grid-cols-2 gap-3">
            <AdminField label="Year" htmlFor="proj-year">
              <AdminInput
                id="proj-year"
                type="number"
                value={yearInput}
                onChange={(e) => setYearInput(e.target.value)}
                placeholder="2026"
              />
            </AdminField>
            <AdminField label="Order" htmlFor="proj-order">
              <AdminInput
                id="proj-order"
                type="number"
                value={order}
                onChange={(e) => setOrder(Number(e.target.value) || 1)}
              />
            </AdminField>
          </div>

          <div className="flex flex-wrap items-center gap-6 sm:col-span-2">
            <label className="inline-flex cursor-pointer items-center gap-2 font-heading text-xs font-medium text-[var(--text)]">
              <input
                type="checkbox"
                checked={visible}
                onChange={(e) => setVisible(e.target.checked)}
                className="h-4 w-4 accent-[var(--accent)]"
              />
              <span>Visible on portfolio</span>
            </label>

            <label className="inline-flex cursor-pointer items-center gap-2 font-heading text-xs font-medium text-[var(--text)]">
              <input
                type="checkbox"
                checked={featured}
                onChange={(e) => setFeatured(e.target.checked)}
                className="h-4 w-4 accent-[var(--accent)]"
              />
              <span>Featured project</span>
            </label>
          </div>

          <div className="sm:col-span-2">
            <FormattedTextField
              id="proj-summary"
              label="Card Summary"
              value={summary}
              onChange={setSummary}
              rows={3}
              maxLength={1000}
            />
          </div>

          <div className="sm:col-span-2">
            <AdminField label="Card Tech Tags (Comma-separated)" htmlFor="proj-tech">
              <AdminInput
                id="proj-tech"
                value={techInput}
                onChange={(e) => setTechInput(e.target.value)}
                placeholder="Next.js, Docker, Cloud Run, Cloudflare R2"
              />
            </AdminField>
          </div>
        </div>
      </AdminCard>

      <AdminCard title="Project Links">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <AdminField label="Live URL" htmlFor="proj-live">
            <AdminInput
              id="proj-live"
              type="url"
              value={liveUrl}
              onChange={(e) => setLiveUrl(e.target.value)}
              placeholder="https://..."
            />
          </AdminField>

          <AdminField label="GitHub URL" htmlFor="proj-github">
            <AdminInput
              id="proj-github"
              type="url"
              value={githubUrl}
              onChange={(e) => setGithubUrl(e.target.value)}
              placeholder="https://github.com/..."
            />
          </AdminField>
        </div>

        <div className="mt-4 space-y-2 border-t border-[var(--divider)] pt-4">
          <div className="flex items-center justify-between">
            <span className="font-heading text-xs font-semibold text-[var(--text)]">
              Extra Links ({otherLinks.length})
            </span>
            <button
              type="button"
              onClick={() => setOtherLinks((prev) => [...prev, { label: "", url: "" }])}
              className={ADMIN_BTN_SECONDARY}
            >
              <Plus className="h-3 w-3" aria-hidden="true" />
              <span>Add Link</span>
            </button>
          </div>

          {otherLinks.map((link, idx) => (
            <div key={idx} className="grid grid-cols-1 gap-2 sm:grid-cols-[160px_1fr_auto]">
              <AdminInput
                value={link.label}
                onChange={(e) =>
                  setOtherLinks((prev) =>
                    prev.map((item, i) => (i === idx ? { ...item, label: e.target.value } : item))
                  )
                }
                placeholder="Label (e.g. Demo)"
              />
              <AdminInput
                type="url"
                value={link.url}
                onChange={(e) =>
                  setOtherLinks((prev) =>
                    prev.map((item, i) => (i === idx ? { ...item, url: e.target.value } : item))
                  )
                }
                placeholder="https://..."
              />
              <button
                type="button"
                onClick={() => setOtherLinks((prev) => prev.filter((_, i) => i !== idx))}
                aria-label="Remove extra link"
                className={ADMIN_BTN_DANGER}
              >
                <Trash2 className="h-3 w-3" aria-hidden="true" />
              </button>
            </div>
          ))}
        </div>
      </AdminCard>

      <AdminCard
        title="Project Icon & Thumbnail (R2)"
        subtitle={`Uploads cleanly into R2 folders projects/${targetSlug || "<slug>"}/icon/ and projects/${targetSlug || "<slug>"}/thumbnail/.`}
      >
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          {/* Icon */}
          <div className="space-y-3">
            <div className="flex items-center gap-3">
              <div className="relative flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden border border-[var(--divider)] bg-[var(--bg)]">
                {icon ? (
                  <Image src={icon} alt="Project icon" fill unoptimized className="object-cover" />
                ) : (
                  <span className="font-chip text-[10px] text-[var(--text-inert)]">none</span>
                )}
              </div>
              <div className="min-w-0 flex-1">
                <AdminField label="Icon URL / Path" htmlFor="proj-icon-url">
                  <AdminInput
                    id="proj-icon-url"
                    value={icon}
                    onChange={(e) => {
                      setIcon(e.target.value);
                      setIconAssetId("");
                    }}
                  />
                </AdminField>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <label className={ADMIN_BTN_SECONDARY}>
                <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{uploadingSlot === "project_icon" ? "Uploading..." : "Upload Icon"}</span>
                <input
                  type="file"
                  accept="image/*"
                  disabled={!r2Configured || !mongoConfigured || Boolean(uploadingSlot)}
                  onChange={(e) => handleAssetUpload("project_icon", e.target.files?.[0])}
                  className="sr-only"
                />
              </label>

              {iconVersions.length > 0 ? (
                <AdminSelect
                  aria-label="Pick icon version"
                  value={icon}
                  onChange={(e) => {
                    const match = iconVersions.find((v) => v.url === e.target.value);
                    setIcon(e.target.value);
                    setIconAssetId(match?.id ?? "");
                  }}
                  className="max-w-[200px]"
                >
                  <option value={icon}>Select R2 version ({iconVersions.length})</option>
                  {iconVersions.map((v) => (
                    <option key={v.id} value={v.url}>
                      v{v.version} · {v.originalFilename}
                    </option>
                  ))}
                </AdminSelect>
              ) : null}
            </div>
          </div>

          {/* Thumbnail */}
          <div className="space-y-3">
            <div className="flex items-center gap-3">
              <div className="relative flex h-16 w-24 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-[var(--divider)] bg-[var(--bg)]">
                {thumbnail ? (
                  <Image
                    src={thumbnail}
                    alt="Project thumbnail"
                    fill
                    unoptimized
                    className="object-cover"
                  />
                ) : (
                  <span className="font-chip text-[10px] text-[var(--text-inert)]">none</span>
                )}
              </div>
              <div className="min-w-0 flex-1">
                <AdminField label="Thumbnail URL / Path" htmlFor="proj-thumb-url">
                  <AdminInput
                    id="proj-thumb-url"
                    value={thumbnail}
                    onChange={(e) => {
                      setThumbnail(e.target.value);
                      setThumbnailAssetId("");
                    }}
                  />
                </AdminField>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <label className={ADMIN_BTN_SECONDARY}>
                <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                <span>
                  {uploadingSlot === "project_thumbnail" ? "Uploading..." : "Upload Thumbnail"}
                </span>
                <input
                  type="file"
                  accept="image/*"
                  disabled={!r2Configured || !mongoConfigured || Boolean(uploadingSlot)}
                  onChange={(e) => handleAssetUpload("project_thumbnail", e.target.files?.[0])}
                  className="sr-only"
                />
              </label>

              {thumbVersions.length > 0 ? (
                <AdminSelect
                  aria-label="Pick thumbnail version"
                  value={thumbnail}
                  onChange={(e) => {
                    const match = thumbVersions.find((v) => v.url === e.target.value);
                    setThumbnail(e.target.value);
                    setThumbnailAssetId(match?.id ?? "");
                  }}
                  className="max-w-[200px]"
                >
                  <option value={thumbnail}>Select R2 version ({thumbVersions.length})</option>
                  {thumbVersions.map((v) => (
                    <option key={v.id} value={v.url}>
                      v{v.version} · {v.originalFilename}
                    </option>
                  ))}
                </AdminSelect>
              ) : null}
            </div>
          </div>
        </div>
      </AdminCard>

      <AdminCard
        title="Popup Details Builder"
        subtitle="Powers the detail modal when a visitor clicks a project row."
        actions={
          <label className="inline-flex cursor-pointer items-center gap-2 font-heading text-xs font-medium text-[var(--text)]">
            <input
              type="checkbox"
              checked={hasDetails}
              onChange={(e) => setHasDetails(e.target.checked)}
              className="h-4 w-4 accent-[var(--accent)]"
            />
            <span>Enable Project Popup</span>
          </label>
        }
      >
        {hasDetails ? (
          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <AdminField label="Tagline" htmlFor="proj-tagline" hint="max 160 chars">
                <AdminInput
                  id="proj-tagline"
                  value={tagline}
                  onChange={(e) => setTagline(e.target.value)}
                />
              </AdminField>

              <AdminField label="Role" htmlFor="proj-role">
                <AdminInput
                  id="proj-role"
                  value={role}
                  onChange={(e) => setRole(e.target.value)}
                  placeholder="Full-Stack Developer / Sole Builder"
                />
              </AdminField>
            </div>

            <FormattedTextField
              id="proj-overview"
              label="Popup Overview"
              value={overview}
              onChange={setOverview}
              rows={4}
              maxLength={2500}
            />

            <AdminField label="Full Technical Stack (Comma-separated)" htmlFor="proj-full-tech">
              <AdminInput
                id="proj-full-tech"
                value={fullTechInput}
                onChange={(e) => setFullTechInput(e.target.value)}
              />
            </AdminField>

            <FormattedTextField
              id="proj-status-note"
              label="Status Note (Optional)"
              value={statusNote}
              onChange={setStatusNote}
              rows={2}
              maxLength={800}
            />

            <div className="space-y-3 border-t border-[var(--divider)] pt-4">
              <div className="flex items-center justify-between">
                <span className="font-heading text-xs font-semibold text-[var(--text)]">
                  Detail Sections ({sections.length})
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setSections((prev) => [...prev, { heading: "New Section", body: "" }])
                  }
                  className={ADMIN_BTN_SECONDARY}
                >
                  <Plus className="h-3 w-3" aria-hidden="true" />
                  <span>Add Section</span>
                </button>
              </div>

              {sections.map((section, secIdx) => (
                <div
                  key={secIdx}
                  className="space-y-3 border border-[var(--divider)] bg-[var(--bg)] p-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-chip text-xs text-[var(--text-muted)]">
                      Section {secIdx + 1}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={secIdx === 0}
                        onClick={() =>
                          setSections((prev) => {
                            const copy = [...prev];
                            const [moved] = copy.splice(secIdx, 1);
                            copy.splice(secIdx - 1, 0, moved);
                            return copy;
                          })
                        }
                        aria-label="Move section up"
                        className={ADMIN_BTN_SECONDARY}
                      >
                        <ArrowUp className="h-3 w-3" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        disabled={secIdx === sections.length - 1}
                        onClick={() =>
                          setSections((prev) => {
                            const copy = [...prev];
                            const [moved] = copy.splice(secIdx, 1);
                            copy.splice(secIdx + 1, 0, moved);
                            return copy;
                          })
                        }
                        aria-label="Move section down"
                        className={ADMIN_BTN_SECONDARY}
                      >
                        <ArrowDown className="h-3 w-3" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setSections((prev) => prev.filter((_, idx) => idx !== secIdx))
                        }
                        aria-label="Delete section"
                        className={ADMIN_BTN_DANGER}
                      >
                        <Trash2 className="h-3 w-3" aria-hidden="true" />
                      </button>
                    </div>
                  </div>

                  <AdminField label="Section Heading">
                    <AdminInput
                      value={section.heading}
                      onChange={(e) =>
                        updateSection(secIdx, { ...section, heading: e.target.value })
                      }
                    />
                  </AdminField>

                  <FormattedTextField
                    label="Section Body (Optional)"
                    value={section.body ?? ""}
                    onChange={(val) => updateSection(secIdx, { ...section, body: val })}
                    rows={2}
                    maxLength={2000}
                  />

                  {/* Bullets */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="font-heading text-[11px] font-semibold text-[var(--text-muted)]">
                        Bullets ({section.bullets?.length ?? 0})
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          updateSection(secIdx, {
                            ...section,
                            bullets: [...(section.bullets ?? []), ""],
                          })
                        }
                        className={ADMIN_BTN_SECONDARY}
                      >
                        <Plus className="h-3 w-3" aria-hidden="true" />
                        <span>Add Bullet</span>
                      </button>
                    </div>
                    {(section.bullets ?? []).map((bullet, bIdx) => (
                      <div key={bIdx} className="flex gap-2">
                        <AdminInput
                          value={bullet}
                          onChange={(e) =>
                            updateSection(secIdx, {
                              ...section,
                              bullets: (section.bullets ?? []).map((item, i) =>
                                i === bIdx ? e.target.value : item
                              ),
                            })
                          }
                          placeholder="Formatted bullet text..."
                        />
                        <button
                          type="button"
                          onClick={() =>
                            updateSection(secIdx, {
                              ...section,
                              bullets: (section.bullets ?? []).filter((_, i) => i !== bIdx),
                            })
                          }
                          aria-label="Remove bullet"
                          className={ADMIN_BTN_DANGER}
                        >
                          <Trash2 className="h-3 w-3" aria-hidden="true" />
                        </button>
                      </div>
                    ))}
                  </div>

                  {/* Highlights */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="font-heading text-[11px] font-semibold text-[var(--text-muted)]">
                        Key-Value Highlights ({section.highlights?.length ?? 0})
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          updateSection(secIdx, {
                            ...section,
                            highlights: [...(section.highlights ?? []), { title: "", detail: "" }],
                          })
                        }
                        className={ADMIN_BTN_SECONDARY}
                      >
                        <Plus className="h-3 w-3" aria-hidden="true" />
                        <span>Add Highlight</span>
                      </button>
                    </div>
                    {(section.highlights ?? []).map((hl, hIdx) => (
                      <div
                        key={hIdx}
                        className="grid grid-cols-1 gap-2 sm:grid-cols-[1fr_2fr_auto]"
                      >
                        <AdminInput
                          value={hl.title}
                          onChange={(e) =>
                            updateSection(secIdx, {
                              ...section,
                              highlights: (section.highlights ?? []).map((item, i) =>
                                i === hIdx ? { ...item, title: e.target.value } : item
                              ),
                            })
                          }
                          placeholder="Title"
                        />
                        <AdminInput
                          value={hl.detail}
                          onChange={(e) =>
                            updateSection(secIdx, {
                              ...section,
                              highlights: (section.highlights ?? []).map((item, i) =>
                                i === hIdx ? { ...item, detail: e.target.value } : item
                              ),
                            })
                          }
                          placeholder="Detail (supports **bold**)"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            updateSection(secIdx, {
                              ...section,
                              highlights: (section.highlights ?? []).filter((_, i) => i !== hIdx),
                            })
                          }
                          aria-label="Remove highlight"
                          className={ADMIN_BTN_DANGER}
                        >
                          <Trash2 className="h-3 w-3" aria-hidden="true" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <p className="font-body text-xs text-[var(--text-muted)]">
            Popup details disabled for this project row. Toggle above to author structured modal
            sections.
          </p>
        )}
      </AdminCard>

      <AdminCard>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <div className="flex-1">
            <AdminField label="Revision Note (Optional)" htmlFor="proj-change-note">
              <AdminInput
                id="proj-change-note"
                value={changeNote}
                onChange={(e) => setChangeNote(e.target.value)}
                placeholder="e.g. Updated architecture bullets and thumbnail"
              />
            </AdminField>
          </div>
          <button type="submit" disabled={!mongoConfigured || saving} className={ADMIN_BTN_PRIMARY}>
            <Save className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{saving ? "Saving..." : isNew ? "Create Project" : "Save Project"}</span>
          </button>
        </div>
      </AdminCard>
    </form>
  );
}

export function ProjectsPanel({
  projects,
  mediaAssets,
  mongoConfigured,
  r2Configured,
  onUpdated,
  onMediaAdded,
  notify,
}: ProjectsPanelProps) {
  const [selectedSlug, setSelectedSlug] = useState<string>(projects[0]?.slug ?? "__new__");

  const isCreatingNew = selectedSlug === "__new__";
  const activeProject =
    (isCreatingNew
      ? createEmptyProject(projects.length + 1)
      : projects.find((p) => p.slug === selectedSlug)) ?? createEmptyProject(projects.length + 1);

  return (
    <div className="space-y-6">
      <AdminSectionHeader
        title="Projects & Details Studio"
        description="Edit card metadata, R2 icons/thumbnails, formatted descriptions, and full popup sections."
        actions={
          <button
            type="button"
            onClick={() => setSelectedSlug("__new__")}
            className={ADMIN_BTN_PRIMARY}
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>New Project</span>
          </button>
        }
      />

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[260px_1fr]">
        <aside className="space-y-1.5 border border-[var(--divider)] bg-[var(--bg-subtle)] p-2 self-start">
          {projects.map((p) => {
            const selected = !isCreatingNew && selectedSlug === p.slug;
            return (
              <button
                key={p.slug}
                type="button"
                onClick={() => setSelectedSlug(p.slug)}
                className={`w-full cursor-pointer border px-3 py-2.5 text-left transition-colors ${
                  selected
                    ? "border-[var(--accent)] bg-[var(--bg)]"
                    : "border-transparent hover:bg-[var(--hover)]"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate font-heading text-xs font-semibold text-[var(--text)]">
                    {p.name}
                  </span>
                  <span className="font-chip text-[10px] text-[var(--text-inert)]">#{p.order}</span>
                </div>
                <div className="mt-1 flex flex-wrap gap-1 font-chip text-[10px] text-[var(--text-muted)]">
                  <span>{p.status ?? "project"}</span>
                  {p.featured ? <span>· featured</span> : null}
                  {p.visible === false || p.hidden ? <span>· hidden</span> : null}
                </div>
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => setSelectedSlug("__new__")}
            className={`flex w-full cursor-pointer items-center gap-1.5 border px-3 py-2 font-heading text-xs font-medium ${
              isCreatingNew
                ? "border-[var(--accent)] bg-[var(--bg)] text-[var(--accent)]"
                : "border-dashed border-[var(--divider)] text-[var(--text-muted)] hover:text-[var(--text)]"
            }`}
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Add Project</span>
          </button>
        </aside>

        <ProjectEditor
          key={`${selectedSlug}:${activeProject.name}:${activeProject.thumbnail ?? ""}:${activeProject.icon ?? ""}`}
          initialProject={activeProject}
          isNew={isCreatingNew}
          mediaAssets={mediaAssets}
          mongoConfigured={mongoConfigured}
          r2Configured={r2Configured}
          onSaved={(saved) => {
            const exists = projects.some((p) => p.slug === saved.slug);
            const next = exists
              ? projects.map((p) => (p.slug === saved.slug ? saved : p))
              : [...projects, saved];
            next.sort((a, b) => a.order - b.order || a.name.localeCompare(b.name));
            onUpdated(next);
            setSelectedSlug(saved.slug);
          }}
          onDeleted={(deletedSlug) => {
            const remaining = projects.filter((p) => p.slug !== deletedSlug);
            onUpdated(remaining);
            setSelectedSlug(remaining[0]?.slug ?? "__new__");
          }}
          onMediaAdded={onMediaAdded}
          notify={notify}
        />
      </div>
    </div>
  );
}
