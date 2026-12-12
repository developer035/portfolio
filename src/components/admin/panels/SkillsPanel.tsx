"use client";

import { ArrowDown, ArrowUp, Pencil, Plus, Save, Trash2 } from "lucide-react";
import { useState, type FormEvent } from "react";
import { adminFetch, slugifyInput, type AdminNotifyFn } from "@/components/admin/admin-client";
import {
  ADMIN_BTN_PRIMARY,
  ADMIN_BTN_SECONDARY,
  AdminCard,
  AdminField,
  AdminInput,
  AdminSectionHeader,
  AdminSelect,
  BrandIconPicker,
} from "@/components/admin/AdminPrimitives";
import { BrandIcon } from "@/components/ui/BrandIcon";
import type { StackCategory, StackSkill } from "@/lib/types";

interface SkillsPanelProps {
  stack: StackCategory[];
  mongoConfigured: boolean;
  onUpdated: (next: StackCategory[]) => void;
  notify: AdminNotifyFn;
}

export function SkillsPanel({ stack, mongoConfigured, onUpdated, notify }: SkillsPanelProps) {
  const [categories, setCategories] = useState<StackCategory[]>(stack);
  const [togglingKey, setTogglingKey] = useState<string | null>(null);
  const [savingAll, setSavingAll] = useState(false);

  const [newSkillCategoryKey, setNewSkillCategoryKey] = useState(stack[0]?.key ?? "");
  const [newSkillLabel, setNewSkillLabel] = useState("");
  const [newSkillKey, setNewSkillKey] = useState("");
  const [newSkillIcon, setNewSkillIcon] = useState("");
  const [newSkillVisible, setNewSkillVisible] = useState(true);

  const [newCatLabel, setNewCatLabel] = useState("");
  const [newCatKey, setNewCatKey] = useState("");

  const [editingSkill, setEditingSkill] = useState<{
    categoryKey: string;
    skill: StackSkill;
  } | null>(null);

  const totalSkills = categories.reduce((sum, cat) => sum + cat.items.length, 0);
  const visibleSkills = categories.reduce(
    (sum, cat) =>
      sum +
      (cat.visible !== false && !cat.hidden
        ? cat.items.filter((item) => item.visible !== false && !item.hidden).length
        : 0),
    0
  );

  async function toggleSkillTickbox(skill: StackSkill) {
    if (!mongoConfigured || togglingKey) return;
    const currentlyVisible = skill.visible !== false && !skill.hidden;
    const nextVisible = !currentlyVisible;
    setTogglingKey(skill.key);

    try {
      const updated = await adminFetch<StackCategory[]>(
        `/api/admin/skills/${encodeURIComponent(skill.key)}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            visible: nextVisible,
            changeNote: `${nextVisible ? "Checked" : "Unchecked"} visibility tickbox for "${skill.label}"`,
          }),
        }
      );
      setCategories(updated);
      onUpdated(updated);
      notify(`${skill.label}: ${nextVisible ? "Visible" : "Hidden"} on live portfolio.`);
    } catch (error) {
      notify(error instanceof Error ? error.message : "Failed to toggle skill.", "error");
    } finally {
      setTogglingKey(null);
    }
  }

  async function saveCategoryVisibility(catKey: string, nextVisible: boolean) {
    if (!mongoConfigured || savingAll) return;
    setSavingAll(true);
    try {
      const updated = await adminFetch<StackCategory[]>("/api/admin/skills", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          categoryKey: catKey,
          categoryVisible: nextVisible,
          changeNote: `${nextVisible ? "Shown" : "Hid"} category "${catKey}"`,
        }),
      });
      setCategories(updated);
      onUpdated(updated);
      notify(`Updated category "${catKey}" visibility.`);
    } catch (error) {
      notify(error instanceof Error ? error.message : "Failed to update category.", "error");
    } finally {
      setSavingAll(false);
    }
  }

  function moveCategoryLocal(idx: number, delta: -1 | 1) {
    const target = idx + delta;
    if (target < 0 || target >= categories.length) return;
    setCategories((prev) => {
      const copy = [...prev];
      const [moved] = copy.splice(idx, 1);
      copy.splice(target, 0, moved);
      return copy.map((c, i) => ({ ...c, order: i + 1 }));
    });
  }

  function moveSkillLocal(catKey: string, skillIdx: number, delta: -1 | 1) {
    setCategories((prev) =>
      prev.map((cat) => {
        if (cat.key !== catKey) return cat;
        const target = skillIdx + delta;
        if (target < 0 || target >= cat.items.length) return cat;
        const nextItems = [...cat.items];
        const [moved] = nextItems.splice(skillIdx, 1);
        nextItems.splice(target, 0, moved);
        return {
          ...cat,
          items: nextItems.map((item, i) => ({ ...item, order: i + 1 })),
        };
      })
    );
  }

  async function saveFullStackLayout(note: string = "Saved Tech Stack layout & order") {
    if (!mongoConfigured || savingAll) return;
    setSavingAll(true);
    try {
      const normalized = categories.map((cat, cIdx) => ({
        ...cat,
        order: cIdx + 1,
        visible: cat.visible !== false && !cat.hidden,
        items: cat.items.map((item, sIdx) => ({
          ...item,
          order: sIdx + 1,
          visible: item.visible !== false && !item.hidden,
        })),
      }));

      const updated = await adminFetch<StackCategory[]>("/api/admin/skills", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ items: normalized, changeNote: note }),
      });
      setCategories(updated);
      onUpdated(updated);
      notify("Saved full Tech Stack ordering & categories.");
    } catch (error) {
      notify(error instanceof Error ? error.message : "Failed to save Tech Stack.", "error");
    } finally {
      setSavingAll(false);
    }
  }

  async function handleAddSkill(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!mongoConfigured || savingAll) return;

    const cleanCatKey = newSkillCategoryKey.trim() || categories[0]?.key || "general";
    const cleanKey = (newSkillKey.trim() || slugifyInput(newSkillLabel)).trim();
    if (!cleanKey || !newSkillLabel.trim()) return;

    setSavingAll(true);
    try {
      const updated = await adminFetch<StackCategory[]>("/api/admin/skills", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          categoryKey: cleanCatKey,
          key: cleanKey,
          label: newSkillLabel.trim(),
          ...(newSkillIcon.trim() ? { icon: newSkillIcon.trim() } : {}),
          visible: newSkillVisible,
          changeNote: `Added skill "${newSkillLabel.trim()}"`,
        }),
      });
      setCategories(updated);
      onUpdated(updated);
      setNewSkillLabel("");
      setNewSkillKey("");
      setNewSkillIcon("");
      setNewSkillVisible(true);
      notify(`Added skill "${newSkillLabel.trim()}".`);
    } catch (error) {
      notify(error instanceof Error ? error.message : "Failed to add skill.", "error");
    } finally {
      setSavingAll(false);
    }
  }

  async function handleSaveEditedSkill(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!mongoConfigured || !editingSkill || savingAll) return;

    setSavingAll(true);
    try {
      const updated = await adminFetch<StackCategory[]>(
        `/api/admin/skills/${encodeURIComponent(editingSkill.skill.key)}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            categoryKey: editingSkill.categoryKey,
            label: editingSkill.skill.label.trim(),
            icon: editingSkill.skill.icon?.trim() || null,
            visible: editingSkill.skill.visible !== false && !editingSkill.skill.hidden,
          }),
        }
      );
      setCategories(updated);
      onUpdated(updated);
      setEditingSkill(null);
      notify(`Updated skill "${editingSkill.skill.label}".`);
    } catch (error) {
      notify(error instanceof Error ? error.message : "Failed to update skill.", "error");
    } finally {
      setSavingAll(false);
    }
  }

  async function handleDeleteSkill(key: string) {
    if (!mongoConfigured || savingAll) return;
    setSavingAll(true);
    try {
      const updated = await adminFetch<StackCategory[]>(
        `/api/admin/skills/${encodeURIComponent(key)}`,
        { method: "DELETE" }
      );
      setCategories(updated);
      onUpdated(updated);
      if (editingSkill?.skill.key === key) setEditingSkill(null);
      notify(`Deleted skill "${key}".`);
    } catch (error) {
      notify(error instanceof Error ? error.message : "Failed to delete skill.", "error");
    } finally {
      setSavingAll(false);
    }
  }

  async function handleAddCategory(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!mongoConfigured || !newCatLabel.trim() || savingAll) return;
    const key = (newCatKey.trim() || slugifyInput(newCatLabel)).trim();
    if (!key) return;

    const next = [
      ...categories,
      {
        key,
        label: newCatLabel.trim(),
        order: categories.length + 1,
        visible: true,
        items: [],
      },
    ];
    setCategories(next);
    setNewCatLabel("");
    setNewCatKey("");
    setNewSkillCategoryKey(key);
    notify(`Prepared category "${newCatLabel.trim()}" — add skills to it or click Save Order.`);
  }

  return (
    <div className="space-y-6">
      <AdminSectionHeader
        title="Skills & Visibility Tickboxes"
        description={`${visibleSkills} of ${totalSkills} skills currently checked visible on your Tech Stack sidebar. Unchecking hides a skill cleanly without deleting it.`}
        actions={
          <button
            type="button"
            disabled={!mongoConfigured || savingAll}
            onClick={() => saveFullStackLayout()}
            className={ADMIN_BTN_PRIMARY}
          >
            <Save className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{savingAll ? "Saving..." : "Save Order & Labels"}</span>
          </button>
        }
      />

      {editingSkill ? (
        <AdminCard
          title={`Editing Skill: ${editingSkill.skill.label}`}
          actions={
            <button
              type="button"
              onClick={() => setEditingSkill(null)}
              className={ADMIN_BTN_SECONDARY}
            >
              Cancel
            </button>
          }
        >
          <form onSubmit={handleSaveEditedSkill} className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <AdminField label="Display Label" htmlFor="edit-skill-label">
                <AdminInput
                  id="edit-skill-label"
                  value={editingSkill.skill.label}
                  onChange={(e) =>
                    setEditingSkill({
                      ...editingSkill,
                      skill: { ...editingSkill.skill, label: e.target.value },
                    })
                  }
                  required
                />
              </AdminField>

              <AdminField label="Category" htmlFor="edit-skill-cat">
                <AdminSelect
                  id="edit-skill-cat"
                  value={editingSkill.categoryKey}
                  onChange={(e) =>
                    setEditingSkill({ ...editingSkill, categoryKey: e.target.value })
                  }
                >
                  {categories.map((cat) => (
                    <option key={cat.key} value={cat.key}>
                      {cat.label}
                    </option>
                  ))}
                </AdminSelect>
              </AdminField>
            </div>

            <BrandIconPicker
              value={editingSkill.skill.icon ?? ""}
              onChange={(nextIcon) =>
                setEditingSkill({
                  ...editingSkill,
                  skill: { ...editingSkill.skill, icon: nextIcon || undefined },
                })
              }
            />

            <div className="flex flex-wrap items-center justify-between gap-3">
              <label className="inline-flex cursor-pointer items-center gap-2 font-heading text-xs font-medium text-[var(--text)]">
                <input
                  type="checkbox"
                  checked={editingSkill.skill.visible !== false && !editingSkill.skill.hidden}
                  onChange={(e) =>
                    setEditingSkill({
                      ...editingSkill,
                      skill: { ...editingSkill.skill, visible: e.target.checked, hidden: false },
                    })
                  }
                  className="h-4 w-4 accent-[var(--accent)]"
                />
                <span>Show skill on portfolio</span>
              </label>

              <button type="submit" disabled={savingAll} className={ADMIN_BTN_PRIMARY}>
                <Save className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Update Skill</span>
              </button>
            </div>
          </form>
        </AdminCard>
      ) : null}

      <div className="space-y-4">
        {categories.map((category, catIdx) => {
          const catVisible = category.visible !== false && !category.hidden;
          return (
            <AdminCard
              key={category.key}
              title={category.label}
              subtitle={`${category.items.filter((i) => i.visible !== false && !i.hidden).length}/${category.items.length} visible · key: ${category.key}`}
              actions={
                <div className="flex flex-wrap items-center gap-2">
                  <label className="inline-flex cursor-pointer items-center gap-1.5 font-heading text-xs text-[var(--text)]">
                    <input
                      type="checkbox"
                      checked={catVisible}
                      onChange={(e) => saveCategoryVisibility(category.key, e.target.checked)}
                      className="h-4 w-4 accent-[var(--accent)]"
                    />
                    <span>Show Category</span>
                  </label>
                  <button
                    type="button"
                    onClick={() => moveCategoryLocal(catIdx, -1)}
                    disabled={catIdx === 0}
                    aria-label={`Move ${category.label} up`}
                    className={ADMIN_BTN_SECONDARY}
                  >
                    <ArrowUp className="h-3 w-3" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => moveCategoryLocal(catIdx, 1)}
                    disabled={catIdx === categories.length - 1}
                    aria-label={`Move ${category.label} down`}
                    className={ADMIN_BTN_SECONDARY}
                  >
                    <ArrowDown className="h-3 w-3" aria-hidden="true" />
                  </button>
                </div>
              }
            >
              {category.items.length === 0 ? (
                <p className="font-body text-xs text-[var(--text-inert)]">
                  No skills in this category yet.
                </p>
              ) : (
                <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
                  {category.items.map((skill, sIdx) => {
                    const checked = skill.visible !== false && !skill.hidden;
                    return (
                      <div
                        key={skill.key}
                        className={`flex items-center justify-between gap-2 border px-3 py-2 ${
                          checked
                            ? "border-[var(--divider)] bg-[var(--bg)]"
                            : "border-dashed border-[var(--divider)] bg-[var(--bg)] opacity-60"
                        }`}
                      >
                        <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-2.5">
                          <input
                            type="checkbox"
                            checked={checked}
                            disabled={togglingKey === skill.key}
                            onChange={() => toggleSkillTickbox(skill)}
                            aria-label={`Show ${skill.label} on portfolio`}
                            className="h-4 w-4 shrink-0 cursor-pointer accent-[var(--accent)]"
                          />
                          {skill.icon ? (
                            <BrandIcon
                              name={skill.icon}
                              className="h-3.5 w-3.5 text-[var(--text-muted)]"
                            />
                          ) : null}
                          <span className="truncate font-chip text-xs font-medium text-[var(--text)]">
                            {skill.label}
                          </span>
                        </label>

                        <div className="flex shrink-0 items-center gap-1">
                          <button
                            type="button"
                            onClick={() => moveSkillLocal(category.key, sIdx, -1)}
                            disabled={sIdx === 0}
                            aria-label={`Move ${skill.label} up`}
                            className="cursor-pointer p-1 text-[var(--text-muted)] hover:text-[var(--text)] disabled:opacity-30"
                          >
                            <ArrowUp className="h-3 w-3" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => moveSkillLocal(category.key, sIdx, 1)}
                            disabled={sIdx === category.items.length - 1}
                            aria-label={`Move ${skill.label} down`}
                            className="cursor-pointer p-1 text-[var(--text-muted)] hover:text-[var(--text)] disabled:opacity-30"
                          >
                            <ArrowDown className="h-3 w-3" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setEditingSkill({ categoryKey: category.key, skill: { ...skill } })
                            }
                            aria-label={`Edit ${skill.label}`}
                            className="cursor-pointer p-1 text-[var(--text-muted)] hover:text-[var(--text)]"
                          >
                            <Pencil className="h-3 w-3" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteSkill(skill.key)}
                            aria-label={`Delete ${skill.label}`}
                            className="cursor-pointer p-1 text-red-400/80 hover:text-red-400"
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
          );
        })}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <AdminCard title="Add New Skill">
          <form onSubmit={handleAddSkill} className="space-y-4">
            <AdminField label="Target Category" htmlFor="new-skill-cat">
              <AdminSelect
                id="new-skill-cat"
                value={newSkillCategoryKey}
                onChange={(e) => setNewSkillCategoryKey(e.target.value)}
              >
                {categories.map((cat) => (
                  <option key={cat.key} value={cat.key}>
                    {cat.label}
                  </option>
                ))}
              </AdminSelect>
            </AdminField>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <AdminField label="Skill Label" htmlFor="new-skill-label">
                <AdminInput
                  id="new-skill-label"
                  value={newSkillLabel}
                  onChange={(e) => {
                    const val = e.target.value;
                    setNewSkillLabel(val);
                    if (!newSkillKey || newSkillKey === slugifyInput(newSkillLabel)) {
                      setNewSkillKey(slugifyInput(val));
                    }
                  }}
                  placeholder="e.g. Cloudflare R2"
                  required
                />
              </AdminField>

              <AdminField label="Unique Key" htmlFor="new-skill-key">
                <AdminInput
                  id="new-skill-key"
                  value={newSkillKey}
                  onChange={(e) => setNewSkillKey(e.target.value)}
                  placeholder="e.g. cloudflare-r2"
                  required
                />
              </AdminField>
            </div>

            <BrandIconPicker value={newSkillIcon} onChange={setNewSkillIcon} />

            <div className="flex flex-wrap items-center justify-between gap-3">
              <label className="inline-flex cursor-pointer items-center gap-2 font-heading text-xs font-medium text-[var(--text)]">
                <input
                  type="checkbox"
                  checked={newSkillVisible}
                  onChange={(e) => setNewSkillVisible(e.target.checked)}
                  className="h-4 w-4 accent-[var(--accent)]"
                />
                <span>Check visible immediately</span>
              </label>

              <button
                type="submit"
                disabled={!mongoConfigured || savingAll}
                className={ADMIN_BTN_PRIMARY}
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Add Skill</span>
              </button>
            </div>
          </form>
        </AdminCard>

        <AdminCard
          title="Add New Category"
          subtitle="Create a category group, then add skills to it and click Save Order."
        >
          <form onSubmit={handleAddCategory} className="space-y-4">
            <AdminField label="Category Label" htmlFor="new-cat-label">
              <AdminInput
                id="new-cat-label"
                value={newCatLabel}
                onChange={(e) => {
                  const val = e.target.value;
                  setNewCatLabel(val);
                  if (!newCatKey || newCatKey === slugifyInput(newCatLabel)) {
                    setNewCatKey(slugifyInput(val));
                  }
                }}
                placeholder="e.g. AI & Systems"
                required
              />
            </AdminField>

            <AdminField label="Category Key" htmlFor="new-cat-key">
              <AdminInput
                id="new-cat-key"
                value={newCatKey}
                onChange={(e) => setNewCatKey(e.target.value)}
                placeholder="e.g. ai-systems"
                required
              />
            </AdminField>

            <button type="submit" className={ADMIN_BTN_SECONDARY}>
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Add Category Group</span>
            </button>
          </form>
        </AdminCard>
      </div>
    </div>
  );
}
