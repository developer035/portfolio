"use client";

import { ArrowDown, ArrowUp, Plus, Save, Trash2, Upload } from "lucide-react";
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
  Experience,
  FeaturedItemConfig,
  FeaturedItemKind,
  MediaAssetRecord,
  Project,
} from "@/lib/types";

interface FeaturedPanelProps {
  featuredItems: FeaturedItemConfig[];
  projects: Project[];
  experiences: Experience[];
  mongoConfigured: boolean;
  r2Configured: boolean;
  onUpdated: (next: FeaturedItemConfig[]) => void;
  onMediaAdded: (asset: MediaAssetRecord) => void;
  notify: AdminNotifyFn;
}

function emptyDraft(nextOrder: number): FeaturedItemConfig {
  return {
    slug: "",
    kind: "youtube",
    title: "",
    subtitle: "",
    summary: "",
    url: "",
    embedUrl: "",
    thumbnail: "",
    tags: [],
    order: nextOrder,
    visible: true,
  };
}

export function FeaturedPanel({
  featuredItems,
  projects,
  experiences,
  mongoConfigured,
  r2Configured,
  onUpdated,
  onMediaAdded,
  notify,
}: FeaturedPanelProps) {
  const [items, setItems] = useState<FeaturedItemConfig[]>(featuredItems);
  const [draft, setDraft] = useState<FeaturedItemConfig>(() =>
    emptyDraft(featuredItems.length + 1)
  );
  const [tagsInput, setTagsInput] = useState("");
  const [editingSlug, setEditingSlug] = useState<string | null>(null);
  const [savingOrder, setSavingOrder] = useState(false);
  const [savingItem, setSavingItem] = useState(false);
  const [uploadingThumb, setUploadingThumb] = useState(false);

  function startEdit(item: FeaturedItemConfig) {
    setEditingSlug(item.slug);
    setDraft({ ...item });
    setTagsInput((item.tags ?? []).join(", "));
  }

  function resetDraft() {
    setEditingSlug(null);
    setDraft(emptyDraft(items.length + 1));
    setTagsInput("");
  }

  function moveItem(index: number, delta: -1 | 1) {
    const target = index + delta;
    if (target < 0 || target >= items.length) return;
    setItems((prev) => {
      const copy = [...prev];
      const [moved] = copy.splice(index, 1);
      copy.splice(target, 0, moved);
      return copy.map((entry, idx) => ({ ...entry, order: idx + 1 }));
    });
  }

  async function toggleVisible(item: FeaturedItemConfig) {
    if (!mongoConfigured) return;
    try {
      const updated = await adminFetch<FeaturedItemConfig[]>("/api/admin/featured", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          slug: item.slug,
          visible: !item.visible,
          changeNote: `${!item.visible ? "Shown" : "Hid"} featured "${item.slug}"`,
        }),
      });
      setItems(updated);
      onUpdated(updated);
      notify(`Updated visibility for "${item.slug}".`);
    } catch (error) {
      notify(error instanceof Error ? error.message : "Failed to toggle visibility.", "error");
    }
  }

  async function saveFullOrder() {
    if (!mongoConfigured || savingOrder) return;
    setSavingOrder(true);
    try {
      const normalized = items.map((item, idx) => ({ ...item, order: idx + 1 }));
      const updated = await adminFetch<FeaturedItemConfig[]>("/api/admin/featured", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          items: normalized,
          changeNote: "Reordered Featured feed items",
        }),
      });
      setItems(updated);
      onUpdated(updated);
      notify("Saved Featured feed order.");
    } catch (error) {
      notify(error instanceof Error ? error.message : "Failed to save order.", "error");
    } finally {
      setSavingOrder(false);
    }
  }

  async function handleSaveItem(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!mongoConfigured || savingItem) return;

    const derivedSlug =
      draft.slug.trim() ||
      (draft.kind === "project" && draft.refSlug
        ? `project-${draft.refSlug}`
        : draft.kind === "experience" && draft.refSlug
          ? `exp-${draft.refSlug}`
          : slugifyInput(draft.title || "featured-item"));

    const cleanTags = tagsInput
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean);

    const payload: FeaturedItemConfig = {
      slug: derivedSlug,
      kind: draft.kind,
      order: draft.order,
      visible: draft.visible,
      ...(draft.kind === "project" || draft.kind === "experience"
        ? { refSlug: draft.refSlug?.trim() }
        : {
            title: draft.title?.trim(),
            ...(draft.subtitle?.trim() ? { subtitle: draft.subtitle.trim() } : {}),
            ...(draft.summary?.trim() ? { summary: draft.summary.trim() } : {}),
            ...(draft.url?.trim() ? { url: draft.url.trim() } : {}),
            ...(draft.embedUrl?.trim() ? { embedUrl: draft.embedUrl.trim() } : {}),
            ...(draft.thumbnail?.trim() ? { thumbnail: draft.thumbnail.trim() } : {}),
            ...(draft.thumbnailAssetId ? { thumbnailAssetId: draft.thumbnailAssetId } : {}),
            ...(cleanTags.length > 0 ? { tags: cleanTags } : {}),
          }),
    };

    setSavingItem(true);
    try {
      const updated = await adminFetch<FeaturedItemConfig[]>("/api/admin/featured", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      setItems(updated);
      onUpdated(updated);
      resetDraft();
      notify(`${editingSlug ? "Updated" : "Added"} featured item "${derivedSlug}".`);
    } catch (error) {
      notify(error instanceof Error ? error.message : "Failed to save featured item.", "error");
    } finally {
      setSavingItem(false);
    }
  }

  async function handleDelete(slug: string) {
    if (!mongoConfigured) return;
    try {
      const updated = await adminFetch<FeaturedItemConfig[]>(
        `/api/admin/featured?slug=${encodeURIComponent(slug)}`,
        { method: "DELETE" }
      );
      setItems(updated);
      onUpdated(updated);
      if (editingSlug === slug) resetDraft();
      notify(`Removed "${slug}" from Featured.`);
    } catch (error) {
      notify(error instanceof Error ? error.message : "Failed to delete featured item.", "error");
    }
  }

  async function handleThumbnailUpload(file: File | undefined) {
    if (!file || uploadingThumb || !r2Configured || !mongoConfigured) return;
    const targetSlug = draft.slug.trim() || slugifyInput(draft.title || "general");
    setUploadingThumb(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("slot", "featured_media");
      formData.append("entityKey", targetSlug);
      formData.append("activate", "false");
      const asset = await adminPostRaw<MediaAssetRecord>("/api/admin/media/upload", formData);
      onMediaAdded(asset);
      setDraft((prev) => ({
        ...prev,
        thumbnail: asset.url,
        thumbnailAssetId: asset.id,
      }));
      notify(`Uploaded cover image to R2 folder featured/${targetSlug}/ (v${asset.version}).`);
    } catch (error) {
      notify(error instanceof Error ? error.message : "Cover upload failed.", "error");
    } finally {
      setUploadingThumb(false);
    }
  }

  function resolveRowTitle(item: FeaturedItemConfig): string {
    if (item.kind === "project") {
      const proj = projects.find((p) => p.slug === item.refSlug);
      return proj ? `${proj.name} (Project)` : `Project: ${item.refSlug ?? item.slug}`;
    }
    if (item.kind === "experience") {
      const exp = experiences.find((e) => e.slug === item.refSlug);
      return exp ? `${exp.org} — ${exp.role}` : `Experience: ${item.refSlug ?? item.slug}`;
    }
    return item.title || item.slug;
  }

  const isLinkedRef = draft.kind === "project" || draft.kind === "experience";

  return (
    <div className="space-y-6">
      <AdminSectionHeader
        title="Featured Feed Manager"
        description="Curate and reorder Projects, Experience entries, YouTube videos, Blog posts, X posts, and Custom Media in the Featured tab."
        actions={
          <button
            type="button"
            disabled={!mongoConfigured || savingOrder}
            onClick={saveFullOrder}
            className={ADMIN_BTN_PRIMARY}
          >
            <Save className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{savingOrder ? "Saving Order..." : "Save Order"}</span>
          </button>
        }
      />

      <AdminCard title={`Current Featured Feed (${items.length})`}>
        {items.length === 0 ? (
          <p className="font-body text-xs text-[var(--text-muted)]">No featured items yet.</p>
        ) : (
          <div className="divide-y divide-[var(--divider)] border border-[var(--divider)] bg-[var(--bg)]">
            {items.map((item, idx) => (
              <div
                key={item.slug}
                className="flex flex-wrap items-center justify-between gap-3 px-3.5 py-3"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <input
                    type="checkbox"
                    aria-label={`Show ${resolveRowTitle(item)} in Featured`}
                    checked={item.visible}
                    onChange={() => toggleVisible(item)}
                    className="h-4 w-4 shrink-0 cursor-pointer accent-[var(--accent)]"
                  />
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="bg-[var(--chip)] px-1.5 py-0.5 font-chip text-[10px] uppercase text-[var(--text-muted)]">
                        {item.kind}
                      </span>
                      <span className="truncate font-heading text-sm font-semibold text-[var(--text)]">
                        {resolveRowTitle(item)}
                      </span>
                    </div>
                    <p className="font-chip text-[11px] text-[var(--text-inert)]">
                      #{idx + 1} · {item.slug}
                      {item.subtitle ? ` · ${item.subtitle}` : ""}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => moveItem(idx, -1)}
                    disabled={idx === 0}
                    aria-label={`Move ${item.slug} up`}
                    className={ADMIN_BTN_SECONDARY}
                  >
                    <ArrowUp className="h-3 w-3" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => moveItem(idx, 1)}
                    disabled={idx === items.length - 1}
                    aria-label={`Move ${item.slug} down`}
                    className={ADMIN_BTN_SECONDARY}
                  >
                    <ArrowDown className="h-3 w-3" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => startEdit(item)}
                    className={ADMIN_BTN_SECONDARY}
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(item.slug)}
                    aria-label={`Delete ${item.slug}`}
                    className={ADMIN_BTN_DANGER}
                  >
                    <Trash2 className="h-3 w-3" aria-hidden="true" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </AdminCard>

      <AdminCard
        title={editingSlug ? `Edit Featured Item: ${editingSlug}` : "Add Item to Featured Feed"}
        actions={
          editingSlug ? (
            <button type="button" onClick={resetDraft} className={ADMIN_BTN_SECONDARY}>
              Cancel Edit
            </button>
          ) : null
        }
      >
        <form onSubmit={handleSaveItem} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <AdminField label="Item Type" htmlFor="feat-kind">
              <AdminSelect
                id="feat-kind"
                value={draft.kind}
                onChange={(e) => {
                  const nextKind = e.target.value as FeaturedItemKind;
                  setDraft({
                    ...draft,
                    kind: nextKind,
                    refSlug:
                      nextKind === "project"
                        ? (projects[0]?.slug ?? "")
                        : nextKind === "experience"
                          ? (experiences[0]?.slug ?? "")
                          : undefined,
                  });
                }}
              >
                <option value="project">Project</option>
                <option value="experience">Experience</option>
                <option value="youtube">YouTube Video</option>
                <option value="blog">Blog Post / Article</option>
                <option value="x_post">X (Twitter) Post</option>
                <option value="media">Custom Media Card</option>
              </AdminSelect>
            </AdminField>

            <AdminField label="Unique Slug" htmlFor="feat-slug" hint="auto if empty">
              <AdminInput
                id="feat-slug"
                value={draft.slug}
                disabled={Boolean(editingSlug)}
                onChange={(e) => setDraft({ ...draft, slug: e.target.value })}
                placeholder="e.g. yt-tiny-vercel-demo"
              />
            </AdminField>

            <AdminField label="Order" htmlFor="feat-order">
              <AdminInput
                id="feat-order"
                type="number"
                value={draft.order}
                onChange={(e) => setDraft({ ...draft, order: Number(e.target.value) || 1 })}
              />
            </AdminField>
          </div>

          {draft.kind === "project" ? (
            <AdminField label="Select Project" htmlFor="feat-ref-project">
              <AdminSelect
                id="feat-ref-project"
                value={draft.refSlug ?? ""}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    refSlug: e.target.value,
                    slug: editingSlug ?? (e.target.value ? `project-${e.target.value}` : ""),
                  })
                }
                required
              >
                <option value="" disabled>
                  Select project...
                </option>
                {projects.map((p) => (
                  <option key={p.slug} value={p.slug}>
                    {p.name} ({p.slug})
                  </option>
                ))}
              </AdminSelect>
            </AdminField>
          ) : draft.kind === "experience" ? (
            <AdminField label="Select Experience" htmlFor="feat-ref-exp">
              <AdminSelect
                id="feat-ref-exp"
                value={draft.refSlug ?? ""}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    refSlug: e.target.value,
                    slug: editingSlug ?? (e.target.value ? `exp-${e.target.value}` : ""),
                  })
                }
                required
              >
                <option value="" disabled>
                  Select experience...
                </option>
                {experiences.map((exp) => (
                  <option key={exp.slug ?? exp.org} value={exp.slug ?? ""}>
                    {exp.org} — {exp.role}
                  </option>
                ))}
              </AdminSelect>
            </AdminField>
          ) : null}

          {!isLinkedRef ? (
            <>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <AdminField label="Title" htmlFor="feat-title">
                  <AdminInput
                    id="feat-title"
                    value={draft.title ?? ""}
                    onChange={(e) => setDraft({ ...draft, title: e.target.value })}
                    required
                  />
                </AdminField>

                <AdminField
                  label="Subtitle"
                  htmlFor="feat-subtitle"
                  hint="e.g. @rohansnerdsalad, Medium, Nov 2026"
                >
                  <AdminInput
                    id="feat-subtitle"
                    value={draft.subtitle ?? ""}
                    onChange={(e) => setDraft({ ...draft, subtitle: e.target.value })}
                  />
                </AdminField>

                <AdminField label="External URL" htmlFor="feat-url">
                  <AdminInput
                    id="feat-url"
                    type="url"
                    value={draft.url ?? ""}
                    onChange={(e) => setDraft({ ...draft, url: e.target.value })}
                    placeholder="https://..."
                  />
                </AdminField>

                {draft.kind === "youtube" ? (
                  <AdminField label="Custom Embed URL (Optional)" htmlFor="feat-embed">
                    <AdminInput
                      id="feat-embed"
                      type="url"
                      value={draft.embedUrl ?? ""}
                      onChange={(e) => setDraft({ ...draft, embedUrl: e.target.value })}
                      placeholder="Auto-generated from YouTube watch/share URL"
                    />
                  </AdminField>
                ) : (
                  <AdminField label="Tags (Comma-separated)" htmlFor="feat-tags">
                    <AdminInput
                      id="feat-tags"
                      value={tagsInput}
                      onChange={(e) => setTagsInput(e.target.value)}
                      placeholder="Next.js, Cloud Run, Cloudflare R2"
                    />
                  </AdminField>
                )}
              </div>

              {draft.kind === "youtube" ? (
                <AdminField label="Tags (Comma-separated)" htmlFor="feat-tags-yt">
                  <AdminInput
                    id="feat-tags-yt"
                    value={tagsInput}
                    onChange={(e) => setTagsInput(e.target.value)}
                    placeholder="Video, Demo, System Design"
                  />
                </AdminField>
              ) : null}

              <FormattedTextField
                id="feat-summary"
                label="Description (Formatted)"
                value={draft.summary ?? ""}
                onChange={(val) => setDraft({ ...draft, summary: val })}
                rows={3}
                maxLength={1200}
              />

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-[1fr_auto] sm:items-end">
                <AdminField label="Cover Thumbnail URL (Optional)" htmlFor="feat-thumb">
                  <AdminInput
                    id="feat-thumb"
                    value={draft.thumbnail ?? ""}
                    onChange={(e) => setDraft({ ...draft, thumbnail: e.target.value })}
                    placeholder="Upload to R2 or paste image URL"
                  />
                </AdminField>
                <label className={ADMIN_BTN_SECONDARY}>
                  <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{uploadingThumb ? "Uploading..." : "Upload Cover to R2"}</span>
                  <input
                    type="file"
                    accept="image/*"
                    disabled={!r2Configured || !mongoConfigured || uploadingThumb}
                    onChange={(e) => handleThumbnailUpload(e.target.files?.[0])}
                    className="sr-only"
                  />
                </label>
              </div>
            </>
          ) : null}

          <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
            <label className="inline-flex cursor-pointer items-center gap-2 font-heading text-xs font-medium text-[var(--text)]">
              <input
                type="checkbox"
                checked={draft.visible}
                onChange={(e) => setDraft({ ...draft, visible: e.target.checked })}
                className="h-4 w-4 accent-[var(--accent)]"
              />
              <span>Visible in Featured tab</span>
            </label>

            <button
              type="submit"
              disabled={!mongoConfigured || savingItem}
              className={ADMIN_BTN_PRIMARY}
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>
                {savingItem ? "Saving..." : editingSlug ? "Update Item" : "Add Featured Item"}
              </span>
            </button>
          </div>
        </form>
      </AdminCard>
    </div>
  );
}
