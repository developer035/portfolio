"use client";

import { ArrowDown, ArrowUp, Plus, Save, Trash2 } from "lucide-react";
import { useState, type FormEvent } from "react";
import { adminFetch, type AdminNotifyFn } from "@/components/admin/admin-client";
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
import type { SiteSettingsData, SlotType, ThemeMode } from "@/lib/types";

interface SiteSettingsPanelProps {
  settings: SiteSettingsData;
  mongoConfigured: boolean;
  onUpdated: (next: SiteSettingsData) => void;
  onJumpToMedia: () => void;
  notify: AdminNotifyFn;
}

export function SiteSettingsPanel({
  settings,
  mongoConfigured,
  onUpdated,
  onJumpToMedia,
  notify,
}: SiteSettingsPanelProps) {
  const [identity, setIdentity] = useState(settings.identity);
  const [paragraphs, setParagraphs] = useState<string[]>(settings.about.paragraphs);
  const [contactEmail, setContactEmail] = useState(settings.contact.email);
  const [appearance, setAppearance] = useState(settings.appearance);
  const [integrations, setIntegrations] = useState(settings.integrations);
  const [slot, setSlot] = useState(settings.slot);
  const [media, setMedia] = useState(settings.media);
  const [changeNote, setChangeNote] = useState("");
  const [saving, setSaving] = useState(false);

  function updateParagraph(index: number, nextValue: string) {
    setParagraphs((prev) => prev.map((item, idx) => (idx === index ? nextValue : item)));
  }

  function addParagraph() {
    setParagraphs((prev) => [...prev, ""]);
  }

  function removeParagraph(index: number) {
    if (paragraphs.length <= 1) return;
    setParagraphs((prev) => prev.filter((_, idx) => idx !== index));
  }

  function moveParagraph(index: number, delta: -1 | 1) {
    const target = index + delta;
    if (target < 0 || target >= paragraphs.length) return;
    setParagraphs((prev) => {
      const copy = [...prev];
      const [moved] = copy.splice(index, 1);
      copy.splice(target, 0, moved);
      return copy;
    });
  }

  async function handleSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!mongoConfigured || saving) return;

    const cleanParagraphs = paragraphs.map((p) => p.trim()).filter(Boolean);
    if (cleanParagraphs.length === 0) {
      notify("Add at least one non-empty About paragraph.", "error");
      return;
    }

    setSaving(true);
    try {
      const updated = await adminFetch<SiteSettingsData>("/api/admin/site", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          identity,
          about: { paragraphs: cleanParagraphs },
          contact: { email: contactEmail },
          appearance,
          integrations,
          slot,
          media,
          ...(changeNote.trim() ? { changeNote: changeNote.trim() } : {}),
        }),
      });
      setChangeNote("");
      onUpdated(updated);
      notify(`Saved site settings (v${updated.version}) and purged live cache.`);
    } catch (error) {
      notify(error instanceof Error ? error.message : "Failed to save site settings.", "error");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSave} className="space-y-6">
      <AdminSectionHeader
        title="Profile, About & Site Settings"
        description={`Active settings v${settings.version}. Updates record a revision snapshot and immediately go live on /.`}
        actions={
          <button type="submit" disabled={!mongoConfigured || saving} className={ADMIN_BTN_PRIMARY}>
            <Save className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{saving ? "Saving..." : "Save & Publish"}</span>
          </button>
        }
      />

      <AdminCard title="Identity & Education">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <AdminField label="Display Name" htmlFor="site-name">
            <AdminInput
              id="site-name"
              value={identity.name}
              onChange={(e) => setIdentity({ ...identity, name: e.target.value })}
              required
            />
          </AdminField>

          <AdminField
            label="Browser Tab Title"
            htmlFor="site-browser-title"
            hint="Shown in the browser tab; leave empty to use Display Name"
          >
            <AdminInput
              id="site-browser-title"
              value={identity.browserTitle}
              onChange={(e) => setIdentity({ ...identity, browserTitle: e.target.value })}
              placeholder={identity.name}
            />
          </AdminField>

          <AdminField label="Handle" htmlFor="site-handle">
            <AdminInput
              id="site-handle"
              value={identity.handle}
              onChange={(e) => setIdentity({ ...identity, handle: e.target.value })}
              required
            />
          </AdminField>

          <AdminField label="Designation" htmlFor="site-designation">
            <AdminInput
              id="site-designation"
              value={identity.designation}
              onChange={(e) => setIdentity({ ...identity, designation: e.target.value })}
            />
          </AdminField>

          <AdminField label="Education" htmlFor="site-education">
            <AdminInput
              id="site-education"
              value={identity.education}
              onChange={(e) => setIdentity({ ...identity, education: e.target.value })}
            />
          </AdminField>

          <AdminField label="Optional Headline" htmlFor="site-headline">
            <AdminInput
              id="site-headline"
              value={identity.headline}
              onChange={(e) => setIdentity({ ...identity, headline: e.target.value })}
              placeholder="Leave empty to hide headline"
            />
          </AdminField>

          <AdminField label="Website Domain" htmlFor="site-website" hint="Used for metadataBase">
            <AdminInput
              id="site-website"
              value={identity.website}
              onChange={(e) => setIdentity({ ...identity, website: e.target.value })}
            />
          </AdminField>

          <AdminField
            label="GitHub Username"
            htmlFor="site-github-username"
            hint="Used for the GitHub contribution calendar"
          >
            <AdminInput
              id="site-github-username"
              value={integrations.githubUsername}
              onChange={(e) => setIntegrations({ ...integrations, githubUsername: e.target.value })}
              placeholder="e.g. octocat"
            />
          </AdminField>

          <AdminField label="Availability Badge Text" htmlFor="site-availability-text">
            <AdminInput
              id="site-availability-text"
              value={identity.availabilityText}
              onChange={(e) => setIdentity({ ...identity, availabilityText: e.target.value })}
            />
          </AdminField>

          <div className="flex items-end pb-2">
            <label className="inline-flex cursor-pointer items-center gap-2 font-heading text-xs font-medium text-[var(--text)]">
              <input
                type="checkbox"
                checked={identity.availabilityShow}
                onChange={(e) => setIdentity({ ...identity, availabilityShow: e.target.checked })}
                className="h-4 w-4 accent-[var(--accent)]"
              />
              <span>Show availability status badge</span>
            </label>
          </div>
        </div>
      </AdminCard>

      <AdminCard
        title="About Paragraphs (Formatted)"
        subtitle="Renders in your profile bio and SEO description. Supports **bold**, *italic*, `code`, and [links](url)."
        actions={
          <button type="button" onClick={addParagraph} className={ADMIN_BTN_SECONDARY}>
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Add Paragraph</span>
          </button>
        }
      >
        <div className="space-y-5">
          {paragraphs.map((paragraph, idx) => (
            <div
              key={idx}
              className="space-y-2 border-b border-[var(--divider)] pb-4 last:border-b-0 last:pb-0"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-chip text-xs text-[var(--text-muted)]">
                  Paragraph {idx + 1}
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => moveParagraph(idx, -1)}
                    disabled={idx === 0}
                    aria-label={`Move paragraph ${idx + 1} up`}
                    className={ADMIN_BTN_SECONDARY}
                  >
                    <ArrowUp className="h-3 w-3" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => moveParagraph(idx, 1)}
                    disabled={idx === paragraphs.length - 1}
                    aria-label={`Move paragraph ${idx + 1} down`}
                    className={ADMIN_BTN_SECONDARY}
                  >
                    <ArrowDown className="h-3 w-3" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => removeParagraph(idx)}
                    disabled={paragraphs.length <= 1}
                    aria-label={`Remove paragraph ${idx + 1}`}
                    className={ADMIN_BTN_DANGER}
                  >
                    <Trash2 className="h-3 w-3" aria-hidden="true" />
                  </button>
                </div>
              </div>

              <FormattedTextField
                id={`about-paragraph-${idx}`}
                label={`Paragraph ${idx + 1}`}
                value={paragraph}
                onChange={(val) => updateParagraph(idx, val)}
                rows={3}
              />
            </div>
          ))}
        </div>
      </AdminCard>

      <AdminCard
        title="Active Profile Media & Resume URLs"
        subtitle="Upload or roll back R2 media versions cleanly in the Media Vault tab."
        actions={
          <button type="button" onClick={onJumpToMedia} className={ADMIN_BTN_SECONDARY}>
            Open Media Vault
          </button>
        }
      >
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <AdminField label="Avatar URL" htmlFor="media-avatar-url">
            <AdminInput
              id="media-avatar-url"
              value={media.avatarUrl}
              onChange={(e) => setMedia({ ...media, avatarUrl: e.target.value })}
            />
          </AdminField>

          <AdminField label="Banner URL" htmlFor="media-banner-url">
            <AdminInput
              id="media-banner-url"
              value={media.bannerUrl}
              onChange={(e) => setMedia({ ...media, bannerUrl: e.target.value })}
            />
          </AdminField>

          <AdminField label="Banner Static Fallback URL" htmlFor="media-banner-static-url">
            <AdminInput
              id="media-banner-static-url"
              value={media.bannerStaticUrl}
              onChange={(e) => setMedia({ ...media, bannerStaticUrl: e.target.value })}
            />
          </AdminField>

          <AdminField label="Resume PDF URL" htmlFor="media-resume-url">
            <AdminInput
              id="media-resume-url"
              value={media.resumeUrl}
              onChange={(e) => setMedia({ ...media, resumeUrl: e.target.value })}
            />
          </AdminField>

          <AdminField
            label="Browser Tab Icon URL"
            htmlFor="media-favicon-url"
            hint="Optional direct URL; uploads can be managed in Media Vault"
          >
            <AdminInput
              id="media-favicon-url"
              value={media.faviconUrl}
              onChange={(e) => setMedia({ ...media, faviconUrl: e.target.value })}
              placeholder="/favicon.ico or https://..."
            />
          </AdminField>
        </div>
      </AdminCard>

      <AdminCard title="Contact, Appearance & Bottom-Left Slot">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <AdminField label="Contact Email" htmlFor="site-contact-email">
            <AdminInput
              id="site-contact-email"
              type="email"
              value={contactEmail}
              onChange={(e) => setContactEmail(e.target.value)}
            />
          </AdminField>

          <AdminField label="Default Theme" htmlFor="site-default-theme">
            <AdminSelect
              id="site-default-theme"
              value={appearance.defaultTheme}
              onChange={(e) =>
                setAppearance({ ...appearance, defaultTheme: e.target.value as ThemeMode })
              }
            >
              <option value="dark">Dark</option>
              <option value="light">Light</option>
            </AdminSelect>
          </AdminField>

          <AdminField label="Bottom-Left Slot Type" htmlFor="site-slot-type">
            <AdminSelect
              id="site-slot-type"
              value={slot.type}
              onChange={(e) => setSlot({ ...slot, type: e.target.value as SlotType })}
            >
              <option value="none">None (hidden)</option>
              <option value="image">Image</option>
              <option value="video">Video</option>
              <option value="embed">Embed</option>
            </AdminSelect>
          </AdminField>

          <div className="flex items-end pb-2">
            <label className="inline-flex cursor-pointer items-center gap-2 font-heading text-xs font-medium text-[var(--text)]">
              <input
                type="checkbox"
                checked={appearance.hideUnconfigured}
                onChange={(e) =>
                  setAppearance({ ...appearance, hideUnconfigured: e.target.checked })
                }
                className="h-4 w-4 accent-[var(--accent)]"
              />
              <span>Hide unconfigured empty links instead of showing inert placeholders</span>
            </label>
          </div>

          {slot.type !== "none" ? (
            <>
              <AdminField label="Slot Source URL / Path" htmlFor="site-slot-src">
                <AdminInput
                  id="site-slot-src"
                  value={slot.src}
                  onChange={(e) => setSlot({ ...slot, src: e.target.value })}
                />
              </AdminField>
              <AdminField label="Slot Title" htmlFor="site-slot-title">
                <AdminInput
                  id="site-slot-title"
                  value={slot.title}
                  onChange={(e) => setSlot({ ...slot, title: e.target.value })}
                />
              </AdminField>
            </>
          ) : null}
        </div>
      </AdminCard>

      <AdminCard title="Commit Change Note & Save">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <div className="flex-1">
            <AdminField label="Revision Note (Optional)" htmlFor="site-change-note">
              <AdminInput
                id="site-change-note"
                value={changeNote}
                onChange={(e) => setChangeNote(e.target.value)}
                placeholder="e.g. Updated About bio with summer internship"
              />
            </AdminField>
          </div>
          <button type="submit" disabled={!mongoConfigured || saving} className={ADMIN_BTN_PRIMARY}>
            <Save className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{saving ? "Saving..." : "Save & Publish"}</span>
          </button>
        </div>
      </AdminCard>
    </form>
  );
}
