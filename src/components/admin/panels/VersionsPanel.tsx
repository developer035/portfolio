"use client";

import { Camera, ChevronDown, ChevronRight, History, RotateCcw } from "lucide-react";
import { useState, type FormEvent } from "react";
import { adminFetch, formatTimestamp, type AdminNotifyFn } from "@/components/admin/admin-client";
import {
  ADMIN_BTN_DANGER,
  ADMIN_BTN_PRIMARY,
  ADMIN_BTN_SECONDARY,
  AdminCard,
  AdminField,
  AdminInput,
  AdminSectionHeader,
  AdminSelect,
} from "@/components/admin/AdminPrimitives";
import type { RevisionRecord, RevisionScope, SiteSnapshotRecord } from "@/lib/types";

interface VersionsPanelProps {
  revisions: RevisionRecord[];
  snapshots: SiteSnapshotRecord[];
  mongoConfigured: boolean;
  onRestoredAll: () => Promise<void>;
  notify: AdminNotifyFn;
}

export function VersionsPanel({
  revisions,
  snapshots,
  mongoConfigured,
  onRestoredAll,
  notify,
}: VersionsPanelProps) {
  const [snapshotLabel, setSnapshotLabel] = useState("");
  const [snapshotNote, setSnapshotNote] = useState("");
  const [creatingSnapshot, setCreatingSnapshot] = useState(false);

  const [scopeFilter, setScopeFilter] = useState<RevisionScope | "all">("all");
  const [entityFilter, setEntityFilter] = useState("");
  const [expandedRevisionId, setExpandedRevisionId] = useState<string | null>(null);
  const [restoringId, setRestoringId] = useState<string | null>(null);
  const [confirmSnapshotId, setConfirmSnapshotId] = useState<string | null>(null);

  const filteredRevisions = revisions.filter((rev) => {
    if (scopeFilter !== "all" && rev.scope !== scopeFilter) return false;
    const q = entityFilter.trim().toLowerCase();
    if (
      q &&
      !rev.entityKey.toLowerCase().includes(q) &&
      !(rev.changeNote ?? "").toLowerCase().includes(q)
    ) {
      return false;
    }
    return true;
  });

  async function handleCreateSnapshot(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!mongoConfigured || !snapshotLabel.trim() || creatingSnapshot) return;
    setCreatingSnapshot(true);
    try {
      const created = await adminFetch<SiteSnapshotRecord>("/api/admin/snapshots", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          label: snapshotLabel.trim(),
          ...(snapshotNote.trim() ? { note: snapshotNote.trim() } : {}),
        }),
      });
      setSnapshotLabel("");
      setSnapshotNote("");
      await onRestoredAll();
      notify(`Created full-site snapshot "${created.label}".`);
    } catch (error) {
      notify(error instanceof Error ? error.message : "Failed to create snapshot.", "error");
    } finally {
      setCreatingSnapshot(false);
    }
  }

  async function handleRestoreSnapshot(snapshot: SiteSnapshotRecord) {
    if (!mongoConfigured || restoringId) return;
    setRestoringId(snapshot.id);
    try {
      await adminFetch(`/api/admin/snapshots/${snapshot.id}/restore`, { method: "POST" });
      setConfirmSnapshotId(null);
      await onRestoredAll();
      notify(`Restored entire portfolio to snapshot "${snapshot.label}".`);
    } catch (error) {
      notify(error instanceof Error ? error.message : "Failed to restore snapshot.", "error");
    } finally {
      setRestoringId(null);
    }
  }

  async function handleRestoreRevision(rev: RevisionRecord) {
    if (!mongoConfigured || restoringId) return;
    setRestoringId(rev.id);
    try {
      await adminFetch(`/api/admin/revisions/${rev.id}/restore`, { method: "POST" });
      await onRestoredAll();
      notify(`Restored ${rev.scope}:${rev.entityKey} to v${rev.version} and purged live cache.`);
    } catch (error) {
      notify(error instanceof Error ? error.message : "Failed to restore revision.", "error");
    } finally {
      setRestoringId(null);
    }
  }

  return (
    <div className="space-y-6">
      <AdminSectionHeader
        title="Version Control & Rollback History"
        description="Every content save writes an immutable revision. Restore any individual item version or roll back the entire portfolio to a named checkpoint."
      />

      <AdminCard
        title="Full-Portfolio Snapshots"
        subtitle="Frozen checkpoints bundling site settings, socials, stack, projects, experiences, achievements, and featured feed."
      >
        <form
          onSubmit={handleCreateSnapshot}
          className="mb-5 grid grid-cols-1 gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end"
        >
          <AdminField label="Snapshot Label" htmlFor="snap-label">
            <AdminInput
              id="snap-label"
              value={snapshotLabel}
              onChange={(e) => setSnapshotLabel(e.target.value)}
              placeholder="e.g. v1.2 Pre-launch"
              required
            />
          </AdminField>

          <AdminField label="Note (Optional)" htmlFor="snap-note">
            <AdminInput
              id="snap-note"
              value={snapshotNote}
              onChange={(e) => setSnapshotNote(e.target.value)}
              placeholder="What makes this checkpoint stable?"
            />
          </AdminField>

          <button
            type="submit"
            disabled={!mongoConfigured || creatingSnapshot || !snapshotLabel.trim()}
            className={ADMIN_BTN_PRIMARY}
          >
            <Camera className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{creatingSnapshot ? "Saving..." : "Create Snapshot"}</span>
          </button>
        </form>

        {snapshots.length === 0 ? (
          <p className="font-body text-xs text-[var(--text-muted)]">
            No site snapshots yet. Create one above or run{" "}
            <code className="bg-[var(--chip)] px-1 font-chip">pnpm seed:db</code>.
          </p>
        ) : (
          <div className="divide-y divide-[var(--divider)] border border-[var(--divider)] bg-[var(--bg)]">
            {snapshots.map((snap) => (
              <div
                key={snap.id}
                className="flex flex-wrap items-center justify-between gap-3 px-3.5 py-3"
              >
                <div className="min-w-0">
                  <p className="font-heading text-sm font-semibold text-[var(--text)]">
                    {snap.label}
                  </p>
                  <p className="font-chip text-[11px] text-[var(--text-muted)]">
                    {formatTimestamp(snap.createdAt)} · {snap.bundle.projects.length} projects ·{" "}
                    {snap.bundle.socials.length} socials · {snap.bundle.featuredItems.length}{" "}
                    featured
                  </p>
                  {snap.note ? (
                    <p className="mt-0.5 font-body text-xs text-[var(--text-muted)]">{snap.note}</p>
                  ) : null}
                </div>

                <div className="flex items-center gap-2">
                  {confirmSnapshotId === snap.id ? (
                    <>
                      <button
                        type="button"
                        disabled={restoringId === snap.id}
                        onClick={() => handleRestoreSnapshot(snap)}
                        className={ADMIN_BTN_DANGER}
                      >
                        {restoringId === snap.id ? "Restoring..." : "Confirm Full Restore"}
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmSnapshotId(null)}
                        className={ADMIN_BTN_SECONDARY}
                      >
                        Cancel
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmSnapshotId(snap.id)}
                      disabled={!mongoConfigured || Boolean(restoringId)}
                      className={ADMIN_BTN_SECONDARY}
                    >
                      <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Restore Full Site</span>
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </AdminCard>

      <AdminCard
        title={`Per-Scope Revision Log (${filteredRevisions.length})`}
        subtitle="Inspect any saved state and revert a single scope without touching other collections."
      >
        <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-[200px_1fr]">
          <AdminSelect
            aria-label="Filter revisions by scope"
            value={scopeFilter}
            onChange={(e) => setScopeFilter(e.target.value as RevisionScope | "all")}
          >
            <option value="all">All scopes</option>
            <option value="site_settings">site_settings</option>
            <option value="project">project</option>
            <option value="skills">skills</option>
            <option value="featured">featured</option>
            <option value="socials">socials</option>
            <option value="experience">experience</option>
            <option value="achievement">achievement</option>
          </AdminSelect>

          <AdminInput
            value={entityFilter}
            onChange={(e) => setEntityFilter(e.target.value)}
            placeholder="Filter by key or change note (e.g. tiny-vercel, default)..."
          />
        </div>

        {filteredRevisions.length === 0 ? (
          <p className="font-body text-xs text-[var(--text-muted)]">
            No matching revisions recorded yet.
          </p>
        ) : (
          <div className="divide-y divide-[var(--divider)] border border-[var(--divider)] bg-[var(--bg)]">
            {filteredRevisions.map((rev) => {
              const isOpen = expandedRevisionId === rev.id;
              return (
                <div key={rev.id} className="px-3.5 py-3">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="bg-[var(--chip)] px-1.5 py-0.5 font-chip text-[10px] font-semibold text-[var(--text)]">
                          v{rev.version}
                        </span>
                        <span className="font-heading text-xs font-semibold text-[var(--accent)]">
                          {rev.scope}
                        </span>
                        <span className="font-chip text-xs text-[var(--text)]">
                          {rev.entityKey}
                        </span>
                      </div>
                      <p className="mt-1 font-body text-xs text-[var(--text-muted)]">
                        {rev.changeNote || "Saved change"} ·{" "}
                        <span className="font-chip text-[11px] text-[var(--text-inert)]">
                          {formatTimestamp(rev.createdAt)}
                        </span>
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setExpandedRevisionId(isOpen ? null : rev.id)}
                        className={ADMIN_BTN_SECONDARY}
                      >
                        {isOpen ? (
                          <ChevronDown className="h-3 w-3" aria-hidden="true" />
                        ) : (
                          <ChevronRight className="h-3 w-3" aria-hidden="true" />
                        )}
                        <span>Inspect JSON</span>
                      </button>

                      <button
                        type="button"
                        disabled={!mongoConfigured || Boolean(restoringId)}
                        onClick={() => handleRestoreRevision(rev)}
                        className={ADMIN_BTN_SECONDARY}
                      >
                        <History className="h-3 w-3" aria-hidden="true" />
                        <span>{restoringId === rev.id ? "Restoring..." : "Restore Version"}</span>
                      </button>
                    </div>
                  </div>

                  {isOpen ? (
                    <pre className="mt-3 max-h-64 overflow-auto border border-[var(--divider)] bg-[var(--bg-subtle)] p-3 font-chip text-[11px] leading-relaxed text-[var(--text-muted)]">
                      {JSON.stringify(rev.snapshot, null, 2)}
                    </pre>
                  ) : null}
                </div>
              );
            })}
          </div>
        )}
      </AdminCard>
    </div>
  );
}
