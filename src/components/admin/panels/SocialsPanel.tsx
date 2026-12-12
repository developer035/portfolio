"use client";

import { ArrowDown, ArrowUp, Plus, Save, Trash2 } from "lucide-react";
import { useState, type FormEvent } from "react";
import { adminFetch, slugifyInput, type AdminNotifyFn } from "@/components/admin/admin-client";
import {
  ADMIN_BTN_DANGER,
  ADMIN_BTN_PRIMARY,
  ADMIN_BTN_SECONDARY,
  AdminCard,
  AdminField,
  AdminInput,
  AdminSectionHeader,
  BrandIconPicker,
} from "@/components/admin/AdminPrimitives";
import { BrandIcon } from "@/components/ui/BrandIcon";
import type { SocialLink } from "@/lib/types";

interface SocialsPanelProps {
  socials: SocialLink[];
  mongoConfigured: boolean;
  onUpdated: (next: SocialLink[]) => void;
  notify: AdminNotifyFn;
}

export function SocialsPanel({ socials, mongoConfigured, onUpdated, notify }: SocialsPanelProps) {
  const [items, setItems] = useState<SocialLink[]>(socials);
  const [editingKey, setEditingKey] = useState<string | null>(null);
  const [keyInput, setKeyInput] = useState("");
  const [label, setLabel] = useState("");
  const [url, setUrl] = useState("");
  const [icon, setIcon] = useState("");
  const [visible, setVisible] = useState(true);
  const [saving, setSaving] = useState(false);

  function loadIntoForm(item: SocialLink) {
    setEditingKey(item.key);
    setKeyInput(item.key);
    setLabel(item.label);
    setUrl(item.url);
    setIcon(item.icon || item.key);
    setVisible(item.visible !== false && !item.hidden);
  }

  function resetForm() {
    setEditingKey(null);
    setKeyInput("");
    setLabel("");
    setUrl("");
    setIcon("");
    setVisible(true);
  }

  function moveRow(idx: number, delta: -1 | 1) {
    const target = idx + delta;
    if (target < 0 || target >= items.length) return;
    setItems((prev) => {
      const copy = [...prev];
      const [moved] = copy.splice(idx, 1);
      copy.splice(target, 0, moved);
      return copy.map((item, i) => ({ ...item, order: i + 1 }));
    });
  }

  async function saveOrderAndList(nextList: SocialLink[], note: string) {
    if (!mongoConfigured || saving) return;
    setSaving(true);
    try {
      const normalized = nextList.map((item, idx) => ({
        key: item.key,
        label: item.label,
        url: item.url,
        icon: item.icon || item.key,
        order: idx + 1,
        visible: item.visible !== false && !item.hidden,
      }));
      const updated = await adminFetch<SocialLink[]>("/api/admin/socials", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ items: normalized, changeNote: note }),
      });
      setItems(updated);
      onUpdated(updated);
      notify("Saved social links & order.");
    } catch (error) {
      notify(error instanceof Error ? error.message : "Failed to save socials.", "error");
    } finally {
      setSaving(false);
    }
  }

  async function handleSaveSocial(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!mongoConfigured || saving) return;

    const cleanKey = (editingKey ?? (keyInput.trim() || slugifyInput(label))).trim();
    if (!cleanKey || !label.trim()) return;

    setSaving(true);
    try {
      const updated = await adminFetch<SocialLink[]>("/api/admin/socials", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          key: cleanKey,
          label: label.trim(),
          url: url.trim(),
          icon: icon.trim() || cleanKey,
          visible,
        }),
      });
      setItems(updated);
      onUpdated(updated);
      resetForm();
      notify(`${editingKey ? "Updated" : "Added"} social "${label.trim()}".`);
    } catch (error) {
      notify(error instanceof Error ? error.message : "Failed to save social link.", "error");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(key: string) {
    if (!mongoConfigured || saving) return;
    setSaving(true);
    try {
      const updated = await adminFetch<SocialLink[]>(
        `/api/admin/socials?key=${encodeURIComponent(key)}`,
        { method: "DELETE" }
      );
      setItems(updated);
      onUpdated(updated);
      if (editingKey === key) resetForm();
      notify(`Deleted social link "${key}".`);
    } catch (error) {
      notify(error instanceof Error ? error.message : "Failed to delete social link.", "error");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <AdminSectionHeader
        title="Social Links"
        description="Reorder links, toggle visibility, or add unlimited custom platforms shown in the Left Rail."
        actions={
          <button
            type="button"
            disabled={!mongoConfigured || saving}
            onClick={() => saveOrderAndList(items, "Reordered social links")}
            className={ADMIN_BTN_PRIMARY}
          >
            <Save className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{saving ? "Saving..." : "Save Order"}</span>
          </button>
        }
      />

      <AdminCard title={`Configured Social Links (${items.length})`}>
        <div className="divide-y divide-[var(--divider)] border border-[var(--divider)] bg-[var(--bg)]">
          {items.map((item, idx) => {
            const isVisible = item.visible !== false && !item.hidden;
            return (
              <div
                key={item.key}
                className="flex flex-wrap items-center justify-between gap-3 px-3.5 py-3"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <input
                    type="checkbox"
                    aria-label={`Show ${item.label}`}
                    checked={isVisible}
                    onChange={() => {
                      const next = items.map((entry, i) =>
                        i === idx ? { ...entry, visible: !isVisible, hidden: false } : entry
                      );
                      setItems(next);
                      void saveOrderAndList(next, `Toggled visibility for ${item.label}`);
                    }}
                    className="h-4 w-4 shrink-0 cursor-pointer accent-[var(--accent)]"
                  />
                  <BrandIcon
                    name={item.icon || item.key}
                    fallback="globe"
                    className="h-4 w-4 text-[var(--text-muted)]"
                  />
                  <div className="min-w-0">
                    <p className="font-heading text-sm font-semibold text-[var(--text)]">
                      {item.label}{" "}
                      <span className="font-chip text-xs text-[var(--text-inert)]">
                        ({item.key})
                      </span>
                    </p>
                    <p className="truncate font-chip text-[11px] text-[var(--text-muted)]">
                      {item.url || "No URL set (renders inert)"}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => moveRow(idx, -1)}
                    disabled={idx === 0}
                    aria-label={`Move ${item.label} up`}
                    className={ADMIN_BTN_SECONDARY}
                  >
                    <ArrowUp className="h-3 w-3" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => moveRow(idx, 1)}
                    disabled={idx === items.length - 1}
                    aria-label={`Move ${item.label} down`}
                    className={ADMIN_BTN_SECONDARY}
                  >
                    <ArrowDown className="h-3 w-3" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => loadIntoForm(item)}
                    className={ADMIN_BTN_SECONDARY}
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(item.key)}
                    aria-label={`Delete ${item.label}`}
                    className={ADMIN_BTN_DANGER}
                  >
                    <Trash2 className="h-3 w-3" aria-hidden="true" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </AdminCard>

      <AdminCard
        title={editingKey ? `Edit Social Link (${editingKey})` : "Add Social Link"}
        actions={
          editingKey ? (
            <button type="button" onClick={resetForm} className={ADMIN_BTN_SECONDARY}>
              Cancel Edit
            </button>
          ) : null
        }
      >
        <form onSubmit={handleSaveSocial} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <AdminField label="Display Label" htmlFor="social-label">
              <AdminInput
                id="social-label"
                value={label}
                onChange={(e) => {
                  const val = e.target.value;
                  setLabel(val);
                  if (!editingKey && (!keyInput || keyInput === slugifyInput(label))) {
                    const derived = slugifyInput(val);
                    setKeyInput(derived);
                    if (!icon || icon === slugifyInput(label)) setIcon(derived);
                  }
                }}
                placeholder="e.g. Bluesky, Hashnode"
                required
              />
            </AdminField>

            <AdminField label="Key" htmlFor="social-key">
              <AdminInput
                id="social-key"
                value={keyInput}
                disabled={Boolean(editingKey)}
                onChange={(e) => setKeyInput(e.target.value)}
                placeholder="e.g. bluesky"
                required
              />
            </AdminField>
          </div>

          <AdminField label="Profile URL" htmlFor="social-url">
            <AdminInput
              id="social-url"
              type="url"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://..."
            />
          </AdminField>

          <BrandIconPicker value={icon} onChange={setIcon} allowEmpty={false} />

          <div className="flex flex-wrap items-center justify-between gap-3">
            <label className="inline-flex cursor-pointer items-center gap-2 font-heading text-xs font-medium text-[var(--text)]">
              <input
                type="checkbox"
                checked={visible}
                onChange={(e) => setVisible(e.target.checked)}
                className="h-4 w-4 accent-[var(--accent)]"
              />
              <span>Visible in Left Rail</span>
            </label>

            <button
              type="submit"
              disabled={!mongoConfigured || saving}
              className={ADMIN_BTN_PRIMARY}
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{editingKey ? "Update Social" : "Add Social"}</span>
            </button>
          </div>
        </form>
      </AdminCard>
    </div>
  );
}
