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
  AdminSelect,
  FormattedTextField,
} from "@/components/admin/AdminPrimitives";
import type { Achievement, AchievementIcon, Experience } from "@/lib/types";

interface ExperiencePanelProps {
  experiences: Experience[];
  mongoConfigured: boolean;
  onUpdated: (next: Experience[]) => void;
  notify: AdminNotifyFn;
}

export function ExperienceSectionPanel({
  experiences,
  mongoConfigured,
  onUpdated,
  notify,
}: ExperiencePanelProps) {
  const [items, setItems] = useState<Experience[]>(experiences);
  const [editingSlug, setEditingSlug] = useState<string | null>(null);
  const [org, setOrg] = useState("");
  const [role, setRole] = useState("");
  const [project, setProject] = useState("");
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("present");
  const [link, setLink] = useState("");
  const [summary, setSummary] = useState("");
  const [visible, setVisible] = useState(true);
  const [saving, setSaving] = useState(false);

  function loadIntoForm(entry: Experience) {
    setEditingSlug(entry.slug ?? slugifyInput(`${entry.org}-${entry.start}`));
    setOrg(entry.org);
    setRole(entry.role);
    setProject(entry.project ?? "");
    setStart(entry.start);
    setEnd(entry.end);
    setLink(entry.link ?? "");
    setSummary(entry.summary ?? "");
    setVisible(entry.visible !== false && !entry.hidden);
  }

  function resetForm() {
    setEditingSlug(null);
    setOrg("");
    setRole("");
    setProject("");
    setStart("");
    setEnd("present");
    setLink("");
    setSummary("");
    setVisible(true);
  }

  function moveRow(idx: number, delta: -1 | 1) {
    const target = idx + delta;
    if (target < 0 || target >= items.length) return;
    setItems((prev) => {
      const copy = [...prev];
      const [moved] = copy.splice(idx, 1);
      copy.splice(target, 0, moved);
      return copy.map((e, i) => ({ ...e, order: i + 1 }));
    });
  }

  async function saveOrderAndVisibility(nextList: Experience[], note: string) {
    if (!mongoConfigured || saving) return;
    setSaving(true);
    try {
      const normalized = nextList.map((item, idx) => ({
        ...item,
        slug: item.slug ?? slugifyInput(`${item.org}-${item.start}-${idx}`),
        order: idx + 1,
        visible: item.visible !== false && !item.hidden,
      }));
      const updated = await adminFetch<Experience[]>("/api/admin/experience", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ items: normalized, changeNote: note }),
      });
      setItems(updated);
      onUpdated(updated);
      notify("Saved experience entries.");
    } catch (error) {
      notify(error instanceof Error ? error.message : "Failed to save experience.", "error");
    } finally {
      setSaving(false);
    }
  }

  async function handleSaveEntry(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!mongoConfigured || saving) return;

    const payload: Experience = {
      ...(editingSlug ? { slug: editingSlug } : {}),
      org: org.trim(),
      role: role.trim(),
      ...(project.trim() ? { project: project.trim() } : {}),
      start: start.trim(),
      end: end.trim(),
      ...(summary.trim() ? { summary: summary.trim() } : {}),
      ...(link.trim() ? { link: link.trim() } : {}),
      visible,
    };

    setSaving(true);
    try {
      const updated = await adminFetch<Experience[]>("/api/admin/experience", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      setItems(updated);
      onUpdated(updated);
      resetForm();
      notify(`${editingSlug ? "Updated" : "Added"} experience entry.`);
    } catch (error) {
      notify(error instanceof Error ? error.message : "Failed to save experience.", "error");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(slug: string) {
    if (!mongoConfigured || saving) return;
    setSaving(true);
    try {
      const updated = await adminFetch<Experience[]>(
        `/api/admin/experience?slug=${encodeURIComponent(slug)}`,
        { method: "DELETE" }
      );
      setItems(updated);
      onUpdated(updated);
      if (editingSlug === slug) resetForm();
      notify(`Deleted experience "${slug}".`);
    } catch (error) {
      notify(error instanceof Error ? error.message : "Failed to delete experience.", "error");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <AdminSectionHeader
        title="Experience"
        description="Manage work, internship, and research experience shown in the Experience tab and Right Column."
        actions={
          <button
            type="button"
            disabled={!mongoConfigured || saving}
            onClick={() => saveOrderAndVisibility(items, "Updated experience order/visibility")}
            className={ADMIN_BTN_PRIMARY}
          >
            <Save className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{saving ? "Saving..." : "Save Order"}</span>
          </button>
        }
      />

      <AdminCard title={`Experience Entries (${items.length})`}>
        {items.length === 0 ? (
          <p className="font-body text-xs text-[var(--text-muted)]">No experience entries yet.</p>
        ) : (
          <div className="divide-y divide-[var(--divider)] border border-[var(--divider)] bg-[var(--bg)]">
            {items.map((item, idx) => {
              const rowSlug = item.slug ?? slugifyInput(`${item.org}-${item.start}-${idx}`);
              const isVisible = item.visible !== false && !item.hidden;
              return (
                <div
                  key={rowSlug}
                  className="flex flex-wrap items-center justify-between gap-3 px-3.5 py-3"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <input
                      type="checkbox"
                      aria-label={`Show ${item.org}`}
                      checked={isVisible}
                      onChange={() => {
                        const next = items.map((entry, i) =>
                          i === idx ? { ...entry, visible: !isVisible, hidden: false } : entry
                        );
                        setItems(next);
                        void saveOrderAndVisibility(next, `Toggled visibility for ${item.org}`);
                      }}
                      className="h-4 w-4 shrink-0 cursor-pointer accent-[var(--accent)]"
                    />
                    <div className="min-w-0">
                      <p className="truncate font-heading text-sm font-semibold text-[var(--text)]">
                        {item.org} · {item.role}
                      </p>
                      <p className="font-chip text-[11px] text-[var(--text-muted)]">
                        {item.start} → {item.end}
                        {item.project ? ` · ${item.project}` : ""}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => moveRow(idx, -1)}
                      disabled={idx === 0}
                      aria-label={`Move ${item.org} up`}
                      className={ADMIN_BTN_SECONDARY}
                    >
                      <ArrowUp className="h-3 w-3" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => moveRow(idx, 1)}
                      disabled={idx === items.length - 1}
                      aria-label={`Move ${item.org} down`}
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
                      onClick={() => handleDelete(rowSlug)}
                      aria-label={`Delete ${item.org}`}
                      className={ADMIN_BTN_DANGER}
                    >
                      <Trash2 className="h-3 w-3" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </AdminCard>

      <AdminCard
        title={editingSlug ? `Edit Experience (${org})` : "Add Experience Entry"}
        actions={
          editingSlug ? (
            <button type="button" onClick={resetForm} className={ADMIN_BTN_SECONDARY}>
              Cancel Edit
            </button>
          ) : null
        }
      >
        <form onSubmit={handleSaveEntry} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <AdminField label="Organization" htmlFor="exp-org">
              <AdminInput
                id="exp-org"
                value={org}
                onChange={(e) => setOrg(e.target.value)}
                required
              />
            </AdminField>

            <AdminField label="Role" htmlFor="exp-role">
              <AdminInput
                id="exp-role"
                value={role}
                onChange={(e) => setRole(e.target.value)}
                required
              />
            </AdminField>

            <AdminField label="Project / Team (Optional)" htmlFor="exp-project">
              <AdminInput
                id="exp-project"
                value={project}
                onChange={(e) => setProject(e.target.value)}
              />
            </AdminField>

            <AdminField label="External Link (Optional)" htmlFor="exp-link">
              <AdminInput
                id="exp-link"
                type="url"
                value={link}
                onChange={(e) => setLink(e.target.value)}
                placeholder="https://..."
              />
            </AdminField>

            <AdminField label="Start (YYYY-MM)" htmlFor="exp-start" hint="e.g. 2026-03">
              <AdminInput
                id="exp-start"
                value={start}
                onChange={(e) => setStart(e.target.value)}
                placeholder="2026-03"
                required
              />
            </AdminField>

            <AdminField label="End (YYYY-MM or 'present')" htmlFor="exp-end">
              <AdminInput
                id="exp-end"
                value={end}
                onChange={(e) => setEnd(e.target.value)}
                placeholder="present"
                required
              />
            </AdminField>
          </div>

          <FormattedTextField
            id="exp-summary"
            label="Summary (Formatted)"
            value={summary}
            onChange={setSummary}
            rows={3}
            maxLength={1200}
          />

          <div className="flex flex-wrap items-center justify-between gap-3">
            <label className="inline-flex cursor-pointer items-center gap-2 font-heading text-xs font-medium text-[var(--text)]">
              <input
                type="checkbox"
                checked={visible}
                onChange={(e) => setVisible(e.target.checked)}
                className="h-4 w-4 accent-[var(--accent)]"
              />
              <span>Visible on portfolio</span>
            </label>

            <button
              type="submit"
              disabled={!mongoConfigured || saving}
              className={ADMIN_BTN_PRIMARY}
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{editingSlug ? "Update Experience" : "Add Experience"}</span>
            </button>
          </div>
        </form>
      </AdminCard>
    </div>
  );
}

interface AchievementsPanelProps {
  achievements: Achievement[];
  mongoConfigured: boolean;
  onUpdated: (next: Achievement[]) => void;
  notify: AdminNotifyFn;
}

export function AchievementsSectionPanel({
  achievements,
  mongoConfigured,
  onUpdated,
  notify,
}: AchievementsPanelProps) {
  const [items, setItems] = useState<Achievement[]>(achievements);
  const [editingSlug, setEditingSlug] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [detail, setDetail] = useState("");
  const [year, setYear] = useState("");
  const [icon, setIcon] = useState<AchievementIcon>("trophy");
  const [highlight, setHighlight] = useState(false);
  const [visible, setVisible] = useState(true);
  const [saving, setSaving] = useState(false);

  function loadIntoForm(entry: Achievement) {
    setEditingSlug(entry.slug ?? slugifyInput(`${entry.title}-${entry.year ?? "entry"}`));
    setTitle(entry.title);
    setDetail(entry.detail ?? "");
    setYear(entry.year ? String(entry.year) : "");
    setIcon(entry.icon ?? "trophy");
    setHighlight(Boolean(entry.highlight));
    setVisible(entry.visible !== false && !entry.hidden);
  }

  function resetForm() {
    setEditingSlug(null);
    setTitle("");
    setDetail("");
    setYear("");
    setIcon("trophy");
    setHighlight(false);
    setVisible(true);
  }

  function moveRow(idx: number, delta: -1 | 1) {
    const target = idx + delta;
    if (target < 0 || target >= items.length) return;
    setItems((prev) => {
      const copy = [...prev];
      const [moved] = copy.splice(idx, 1);
      copy.splice(target, 0, moved);
      return copy.map((e, i) => ({ ...e, order: i + 1 }));
    });
  }

  async function saveOrderAndVisibility(nextList: Achievement[], note: string) {
    if (!mongoConfigured || saving) return;
    setSaving(true);
    try {
      const normalized = nextList.map((item, idx) => ({
        ...item,
        slug: item.slug ?? slugifyInput(`${item.title}-${item.year ?? idx}`),
        order: idx + 1,
        visible: item.visible !== false && !item.hidden,
      }));
      const updated = await adminFetch<Achievement[]>("/api/admin/achievements", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ items: normalized, changeNote: note }),
      });
      setItems(updated);
      onUpdated(updated);
      notify("Saved achievements.");
    } catch (error) {
      notify(error instanceof Error ? error.message : "Failed to save achievements.", "error");
    } finally {
      setSaving(false);
    }
  }

  async function handleSaveEntry(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!mongoConfigured || saving) return;

    const parsedYear = year.trim() ? Number(year.trim()) : undefined;
    const payload: Achievement = {
      ...(editingSlug ? { slug: editingSlug } : {}),
      title: title.trim(),
      ...(detail.trim() ? { detail: detail.trim() } : {}),
      ...(parsedYear && Number.isFinite(parsedYear) ? { year: parsedYear } : {}),
      icon,
      highlight,
      visible,
    };

    setSaving(true);
    try {
      const updated = await adminFetch<Achievement[]>("/api/admin/achievements", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      setItems(updated);
      onUpdated(updated);
      resetForm();
      notify(`${editingSlug ? "Updated" : "Added"} achievement.`);
    } catch (error) {
      notify(error instanceof Error ? error.message : "Failed to save achievement.", "error");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(slug: string) {
    if (!mongoConfigured || saving) return;
    setSaving(true);
    try {
      const updated = await adminFetch<Achievement[]>(
        `/api/admin/achievements?slug=${encodeURIComponent(slug)}`,
        { method: "DELETE" }
      );
      setItems(updated);
      onUpdated(updated);
      if (editingSlug === slug) resetForm();
      notify(`Deleted achievement "${slug}".`);
    } catch (error) {
      notify(error instanceof Error ? error.message : "Failed to delete achievement.", "error");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <AdminSectionHeader
        title="Achievements"
        description="Manage hackathon wins, awards, and milestones displayed in the Achievements feed and Right Column."
        actions={
          <button
            type="button"
            disabled={!mongoConfigured || saving}
            onClick={() => saveOrderAndVisibility(items, "Updated achievements order/visibility")}
            className={ADMIN_BTN_PRIMARY}
          >
            <Save className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{saving ? "Saving..." : "Save Order"}</span>
          </button>
        }
      />

      <AdminCard title={`Achievement Entries (${items.length})`}>
        {items.length === 0 ? (
          <p className="font-body text-xs text-[var(--text-muted)]">No achievements yet.</p>
        ) : (
          <div className="divide-y divide-[var(--divider)] border border-[var(--divider)] bg-[var(--bg)]">
            {items.map((item, idx) => {
              const rowSlug = item.slug ?? slugifyInput(`${item.title}-${item.year ?? idx}`);
              const isVisible = item.visible !== false && !item.hidden;
              return (
                <div
                  key={rowSlug}
                  className="flex flex-wrap items-center justify-between gap-3 px-3.5 py-3"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <input
                      type="checkbox"
                      aria-label={`Show ${item.title}`}
                      checked={isVisible}
                      onChange={() => {
                        const next = items.map((entry, i) =>
                          i === idx ? { ...entry, visible: !isVisible, hidden: false } : entry
                        );
                        setItems(next);
                        void saveOrderAndVisibility(next, `Toggled visibility for ${item.title}`);
                      }}
                      className="h-4 w-4 shrink-0 cursor-pointer accent-[var(--accent)]"
                    />
                    <div className="min-w-0">
                      <p className="truncate font-heading text-sm font-semibold text-[var(--text)]">
                        {item.title}
                        {item.highlight ? " ★" : ""}
                      </p>
                      <p className="truncate font-body text-xs text-[var(--text-muted)]">
                        {[item.detail, item.year, item.icon].filter(Boolean).join(" · ")}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => moveRow(idx, -1)}
                      disabled={idx === 0}
                      aria-label={`Move ${item.title} up`}
                      className={ADMIN_BTN_SECONDARY}
                    >
                      <ArrowUp className="h-3 w-3" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => moveRow(idx, 1)}
                      disabled={idx === items.length - 1}
                      aria-label={`Move ${item.title} down`}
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
                      onClick={() => handleDelete(rowSlug)}
                      aria-label={`Delete ${item.title}`}
                      className={ADMIN_BTN_DANGER}
                    >
                      <Trash2 className="h-3 w-3" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </AdminCard>

      <AdminCard
        title={editingSlug ? `Edit Achievement (${title})` : "Add Achievement"}
        actions={
          editingSlug ? (
            <button type="button" onClick={resetForm} className={ADMIN_BTN_SECONDARY}>
              Cancel Edit
            </button>
          ) : null
        }
      >
        <form onSubmit={handleSaveEntry} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <AdminField label="Title" htmlFor="ach-title">
              <AdminInput
                id="ach-title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
              />
            </AdminField>

            <AdminField label="Detail (Optional)" htmlFor="ach-detail">
              <AdminInput
                id="ach-detail"
                value={detail}
                onChange={(e) => setDetail(e.target.value)}
                placeholder="e.g. 1st Place · National Track"
              />
            </AdminField>

            <AdminField label="Year (Optional)" htmlFor="ach-year">
              <AdminInput
                id="ach-year"
                type="number"
                value={year}
                onChange={(e) => setYear(e.target.value)}
                placeholder="2025"
              />
            </AdminField>

            <AdminField label="Icon" htmlFor="ach-icon">
              <AdminSelect
                id="ach-icon"
                value={icon}
                onChange={(e) => setIcon(e.target.value as AchievementIcon)}
              >
                <option value="trophy">Trophy</option>
                <option value="medal">Medal</option>
                <option value="award">Award</option>
              </AdminSelect>
            </AdminField>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap gap-6">
              <label className="inline-flex cursor-pointer items-center gap-2 font-heading text-xs font-medium text-[var(--text)]">
                <input
                  type="checkbox"
                  checked={highlight}
                  onChange={(e) => setHighlight(e.target.checked)}
                  className="h-4 w-4 accent-[var(--accent)]"
                />
                <span>Highlight with accent icon</span>
              </label>

              <label className="inline-flex cursor-pointer items-center gap-2 font-heading text-xs font-medium text-[var(--text)]">
                <input
                  type="checkbox"
                  checked={visible}
                  onChange={(e) => setVisible(e.target.checked)}
                  className="h-4 w-4 accent-[var(--accent)]"
                />
                <span>Visible on portfolio</span>
              </label>
            </div>

            <button
              type="submit"
              disabled={!mongoConfigured || saving}
              className={ADMIN_BTN_PRIMARY}
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{editingSlug ? "Update Achievement" : "Add Achievement"}</span>
            </button>
          </div>
        </form>
      </AdminCard>
    </div>
  );
}
