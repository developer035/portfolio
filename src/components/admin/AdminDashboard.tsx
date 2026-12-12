"use client";

import {
  ArrowUpRight,
  Award,
  Briefcase,
  CheckSquare,
  FolderGit2,
  History,
  Image as ImageIcon,
  LogOut,
  RefreshCw,
  Share2,
  Sparkles,
  User,
  X,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useState, type ReactNode } from "react";
import { adminFetch, type AdminNotifyFn } from "@/components/admin/admin-client";
import { ADMIN_BTN_SECONDARY } from "@/components/admin/AdminPrimitives";
import {
  AchievementsSectionPanel,
  ExperienceSectionPanel,
} from "@/components/admin/panels/ExperienceAchievementsPanel";
import { FeaturedPanel } from "@/components/admin/panels/FeaturedPanel";
import { MediaVaultPanel } from "@/components/admin/panels/MediaVaultPanel";
import { ProjectsPanel } from "@/components/admin/panels/ProjectsPanel";
import { SiteSettingsPanel } from "@/components/admin/panels/SiteSettingsPanel";
import { SkillsPanel } from "@/components/admin/panels/SkillsPanel";
import { SocialsPanel } from "@/components/admin/panels/SocialsPanel";
import { VersionsPanel } from "@/components/admin/panels/VersionsPanel";
import { ThemeToggle } from "@/components/layout/ThemeToggle";
import type {
  Achievement,
  AdminBootstrapData,
  Experience,
  FeaturedItemConfig,
  MediaAssetRecord,
  Project,
  RevisionRecord,
  SiteSettingsData,
  SiteSnapshotRecord,
  SocialLink,
  StackCategory,
  ThemeMode,
} from "@/lib/types";

type AdminTabId =
  | "site"
  | "media"
  | "featured"
  | "projects"
  | "skills"
  | "experience"
  | "achievements"
  | "socials"
  | "versions";

const NAV_ITEMS: Array<{ id: AdminTabId; label: string; icon: ReactNode }> = [
  {
    id: "site",
    label: "Profile & About",
    icon: <User className="h-3.5 w-3.5" aria-hidden="true" />,
  },
  {
    id: "media",
    label: "Media Vault (R2)",
    icon: <ImageIcon className="h-3.5 w-3.5" aria-hidden="true" />,
  },
  {
    id: "featured",
    label: "Featured Feed",
    icon: <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />,
  },
  {
    id: "projects",
    label: "Projects",
    icon: <FolderGit2 className="h-3.5 w-3.5" aria-hidden="true" />,
  },
  {
    id: "skills",
    label: "Skills & Tickboxes",
    icon: <CheckSquare className="h-3.5 w-3.5" aria-hidden="true" />,
  },
  {
    id: "experience",
    label: "Experience",
    icon: <Briefcase className="h-3.5 w-3.5" aria-hidden="true" />,
  },
  {
    id: "achievements",
    label: "Achievements",
    icon: <Award className="h-3.5 w-3.5" aria-hidden="true" />,
  },
  {
    id: "socials",
    label: "Social Links",
    icon: <Share2 className="h-3.5 w-3.5" aria-hidden="true" />,
  },
  {
    id: "versions",
    label: "Versions & Rollback",
    icon: <History className="h-3.5 w-3.5" aria-hidden="true" />,
  },
];

interface AdminDashboardProps {
  initialData: AdminBootstrapData;
  defaultTheme: ThemeMode;
}

export function AdminDashboard({ initialData, defaultTheme }: AdminDashboardProps) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<AdminTabId>("site");
  const [data, setData] = useState<AdminBootstrapData>(initialData);
  const [revisionNonce, setRevisionNonce] = useState(0);
  const [toast, setToast] = useState<{ message: string; tone: "ok" | "error" } | null>(null);
  const [purging, setPurging] = useState(false);
  const [bootstrapping, setBootstrapping] = useState(false);

  const notify: AdminNotifyFn = useCallback((message, tone = "ok") => {
    setToast({ message, tone });
  }, []);

  const refreshAllData = useCallback(async () => {
    const [
      bootstrapStatus,
      siteSettings,
      socials,
      stack,
      projects,
      experiences,
      achievements,
      featuredItems,
      mediaAssets,
      revisions,
      snapshots,
    ] = await Promise.all([
      adminFetch<{ mongoSeeded: boolean }>("/api/admin/bootstrap"),
      adminFetch<SiteSettingsData>("/api/admin/site"),
      adminFetch<SocialLink[]>("/api/admin/socials"),
      adminFetch<StackCategory[]>("/api/admin/skills"),
      adminFetch<Project[]>("/api/admin/projects"),
      adminFetch<Experience[]>("/api/admin/experience"),
      adminFetch<Achievement[]>("/api/admin/achievements"),
      adminFetch<FeaturedItemConfig[]>("/api/admin/featured"),
      adminFetch<MediaAssetRecord[]>("/api/admin/media?limit=120"),
      adminFetch<RevisionRecord[]>("/api/admin/revisions?limit=80"),
      adminFetch<SiteSnapshotRecord[]>("/api/admin/snapshots?limit=30"),
    ]);

    setData((prev) => ({
      ...prev,
      status: { ...prev.status, mongoSeeded: bootstrapStatus.mongoSeeded, mongoError: undefined },
      siteSettings,
      socials,
      stack,
      projects,
      experiences,
      achievements,
      featuredItems,
      mediaAssets,
      revisions,
      snapshots,
    }));
    setRevisionNonce((n) => n + 1);
  }, []);

  const refreshHistoryLists = useCallback(async () => {
    try {
      const [revisions, snapshots] = await Promise.all([
        adminFetch<RevisionRecord[]>("/api/admin/revisions?limit=80"),
        adminFetch<SiteSnapshotRecord[]>("/api/admin/snapshots?limit=30"),
      ]);
      setData((prev) => ({
        ...prev,
        revisions,
        snapshots,
      }));
    } catch {
      // Non-fatal background log refresh
    }
  }, []);

  async function handlePurgeCache() {
    if (purging) return;
    setPurging(true);
    try {
      const res = await fetch("/api/revalidate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tags: ["portfolio"] }),
        credentials: "same-origin",
      });
      if (!res.ok) {
        const json = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(json.error || `Failed (${res.status})`);
      }
      notify("Purged Next.js public portfolio cache.");
    } catch (error) {
      notify(error instanceof Error ? error.message : "Failed to purge cache.", "error");
    } finally {
      setPurging(false);
    }
  }

  async function handleLogout() {
    await fetch("/api/admin/session", { method: "DELETE", credentials: "same-origin" });
    router.refresh();
  }

  async function handleBootstrapMongo() {
    if (bootstrapping) return;
    setBootstrapping(true);
    try {
      const result = await adminFetch<{ seededScopes: string[] }>("/api/admin/bootstrap", {
        method: "POST",
      });
      await refreshAllData();
      notify(
        result.seededScopes.length > 0
          ? `Imported ${result.seededScopes.join(", ")} into MongoDB.`
          : "All local content collections are already in MongoDB."
      );
    } catch (error) {
      notify(error instanceof Error ? error.message : "Failed to import local content.", "error");
    } finally {
      setBootstrapping(false);
    }
  }

  function applyMediaUpdate(asset: MediaAssetRecord, activated: boolean) {
    setData((prev) => {
      const nextMediaAssets = [asset, ...prev.mediaAssets.filter((m) => m.id !== asset.id)];
      if (!activated) {
        return { ...prev, mediaAssets: nextMediaAssets };
      }

      const nextSettings = { ...prev.siteSettings, media: { ...prev.siteSettings.media } };
      let nextProjects = prev.projects;
      let nextFeatured = prev.featuredItems;

      switch (asset.slot) {
        case "avatar":
          nextSettings.media.avatarAssetId = asset.id;
          nextSettings.media.avatarUrl = asset.url;
          break;
        case "favicon":
          nextSettings.media.faviconAssetId = asset.id;
          nextSettings.media.faviconUrl = asset.url;
          break;
        case "banner":
          nextSettings.media.bannerAssetId = asset.id;
          nextSettings.media.bannerUrl = asset.url;
          break;
        case "banner_static":
          nextSettings.media.bannerStaticAssetId = asset.id;
          nextSettings.media.bannerStaticUrl = asset.url;
          break;
        case "resume":
          nextSettings.media.resumeAssetId = asset.id;
          nextSettings.media.resumeUrl = asset.url;
          break;
        case "project_icon":
          nextProjects = prev.projects.map((p) =>
            p.slug === asset.entityKey ? { ...p, icon: asset.url, iconAssetId: asset.id } : p
          );
          break;
        case "project_thumbnail":
          nextProjects = prev.projects.map((p) =>
            p.slug === asset.entityKey
              ? { ...p, thumbnail: asset.url, thumbnailAssetId: asset.id }
              : p
          );
          break;
        case "featured_media":
          nextFeatured = prev.featuredItems.map((f) =>
            f.slug === asset.entityKey
              ? { ...f, thumbnail: asset.url, thumbnailAssetId: asset.id }
              : f
          );
          break;
      }

      return {
        ...prev,
        mediaAssets: nextMediaAssets,
        siteSettings: nextSettings,
        projects: nextProjects,
        featuredItems: nextFeatured,
      };
    });
  }

  const mongoReady = data.status.mongoConfigured && !data.status.mongoError;

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text)]">
      {/* Top Studio Header */}
      <header className="sticky top-0 z-30 border-b border-[var(--divider)] bg-[var(--bg)]/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex flex-wrap items-center gap-3">
            <span className="font-heading text-sm font-bold tracking-tight text-[var(--text)]">
              {data.siteSettings.identity.name} / Admin
            </span>

            <div className="flex flex-wrap items-center gap-1.5 font-chip text-[11px]">
              <span
                className={`px-2 py-0.5 ${
                  mongoReady
                    ? "bg-[var(--chip)] text-[var(--status-ok)]"
                    : "bg-amber-500/15 text-amber-400"
                }`}
              >
                MongoDB:{" "}
                {!data.status.mongoConfigured
                  ? "Unconfigured"
                  : data.status.mongoError
                    ? "Error"
                    : data.status.mongoSeeded
                      ? "Live"
                      : "Unseeded"}
              </span>

              <span
                className={`px-2 py-0.5 ${
                  data.status.r2Configured
                    ? "bg-[var(--chip)] text-[var(--status-ok)]"
                    : "bg-amber-500/15 text-amber-400"
                }`}
              >
                R2: {data.status.r2Configured ? data.status.r2Bucket : "Unconfigured"}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handlePurgeCache}
              disabled={purging}
              className={ADMIN_BTN_SECONDARY}
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{purging ? "Purging..." : "Purge Cache"}</span>
            </button>

            <Link
              href="/"
              target="_blank"
              rel="noopener noreferrer"
              className={ADMIN_BTN_SECONDARY}
            >
              <span>Live Site</span>
              <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>

            <ThemeToggle defaultTheme={defaultTheme} />

            <button type="button" onClick={handleLogout} className={ADMIN_BTN_SECONDARY}>
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Logout</span>
            </button>
          </div>
        </div>

        {/* Mobile Tab Strip */}
        <nav
          aria-label="Admin sections"
          className="no-scrollbar flex overflow-x-auto border-t border-[var(--divider)] lg:hidden"
        >
          {NAV_ITEMS.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`inline-flex shrink-0 cursor-pointer items-center gap-1.5 border-b-2 px-3.5 py-2.5 font-heading text-xs font-medium whitespace-nowrap transition-colors ${
                  active
                    ? "border-[var(--accent)] text-[var(--text)]"
                    : "border-transparent text-[var(--text-muted)] hover:text-[var(--text)]"
                }`}
              >
                {item.icon}
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>
      </header>

      <div className="mx-auto grid max-w-[1440px] grid-cols-1 lg:grid-cols-[230px_1fr]">
        {/* Desktop Sidebar */}
        <aside className="hidden border-r border-[var(--divider)] lg:block">
          <nav aria-label="Admin sections" className="sticky top-[57px] space-y-1 p-3">
            {NAV_ITEMS.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`flex w-full cursor-pointer items-center gap-2.5 px-3 py-2 text-left font-heading text-xs font-medium transition-colors ${
                    active
                      ? "bg-[var(--chip)] text-[var(--text)] border-l-2 border-[var(--accent)]"
                      : "text-[var(--text-muted)] hover:bg-[var(--hover)] hover:text-[var(--text)]"
                  }`}
                >
                  {item.icon}
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </aside>

        {/* Active Panel Content */}
        <main className="min-w-0 px-4 py-6 sm:px-6 lg:px-8">
          {data.status.mongoError ? (
            <div className="mb-6 border border-red-500/40 bg-red-500/10 p-4 font-body text-xs text-[var(--text)]">
              <p className="font-heading font-semibold text-red-400">
                MongoDB connection failed (showing local JSON fallback read-only):
              </p>
              <p className="mt-1 font-chip text-[11px] text-[var(--text-muted)]">
                {data.status.mongoError}
              </p>
            </div>
          ) : !data.status.mongoConfigured ? (
            <div className="mb-6 border border-amber-500/40 bg-amber-500/10 p-4 font-body text-xs text-[var(--text)]">
              <code className="font-chip">MONGODB_URI</code> is not set yet. Previewing local JSON
              files — add <code className="font-chip">MONGODB_URI</code> and restart the server to
              save live edits.
            </div>
          ) : !data.status.mongoSeeded ? (
            <div className="mb-6 flex flex-wrap items-center justify-between gap-3 border border-amber-500/40 bg-amber-500/10 p-4 font-body text-xs text-[var(--text)]">
              <span>
                Some collections are still serving local{" "}
                <code className="font-chip">/content/*.json</code> fallback. Import remaining local
                data into MongoDB without overwriting your uploaded media.
              </span>
              <button
                type="button"
                disabled={bootstrapping}
                onClick={handleBootstrapMongo}
                className={ADMIN_BTN_SECONDARY}
              >
                {bootstrapping ? "Importing..." : "Import /content/*.json to MongoDB"}
              </button>
            </div>
          ) : null}

          {activeTab === "site" ? (
            <SiteSettingsPanel
              key={`site-${revisionNonce}`}
              settings={data.siteSettings}
              mongoConfigured={mongoReady}
              onUpdated={(next) => {
                setData((prev) => ({
                  ...prev,
                  siteSettings: next,
                }));
                void refreshHistoryLists();
              }}
              onJumpToMedia={() => setActiveTab("media")}
              notify={notify}
            />
          ) : null}

          {activeTab === "media" ? (
            <MediaVaultPanel
              key={`media-${revisionNonce}`}
              mediaAssets={data.mediaAssets}
              siteSettings={data.siteSettings}
              projects={data.projects}
              featuredItems={data.featuredItems}
              mongoConfigured={mongoReady}
              r2Configured={data.status.r2Configured}
              r2Bucket={data.status.r2Bucket}
              onMediaUploaded={applyMediaUpdate}
              onRefreshAll={refreshAllData}
              notify={notify}
            />
          ) : null}

          {activeTab === "featured" ? (
            <FeaturedPanel
              key={`featured-${revisionNonce}`}
              featuredItems={data.featuredItems}
              projects={data.projects}
              experiences={data.experiences}
              mongoConfigured={mongoReady}
              r2Configured={data.status.r2Configured}
              onUpdated={(next) => {
                setData((prev) => ({
                  ...prev,
                  featuredItems: next,
                }));
                void refreshHistoryLists();
              }}
              onMediaAdded={(asset) => applyMediaUpdate(asset, false)}
              notify={notify}
            />
          ) : null}

          {activeTab === "projects" ? (
            <ProjectsPanel
              key={`projects-${revisionNonce}`}
              projects={data.projects}
              mediaAssets={data.mediaAssets}
              mongoConfigured={mongoReady}
              r2Configured={data.status.r2Configured}
              onUpdated={(next) => {
                setData((prev) => ({
                  ...prev,
                  projects: next,
                }));
                void refreshHistoryLists();
              }}
              onMediaAdded={(asset) => applyMediaUpdate(asset, true)}
              notify={notify}
            />
          ) : null}

          {activeTab === "skills" ? (
            <SkillsPanel
              key={`skills-${revisionNonce}`}
              stack={data.stack}
              mongoConfigured={mongoReady}
              onUpdated={(next) => {
                setData((prev) => ({
                  ...prev,
                  stack: next,
                }));
                void refreshHistoryLists();
              }}
              notify={notify}
            />
          ) : null}

          {activeTab === "experience" ? (
            <ExperienceSectionPanel
              key={`experience-${revisionNonce}`}
              experiences={data.experiences}
              mongoConfigured={mongoReady}
              onUpdated={(next) => {
                setData((prev) => ({
                  ...prev,
                  experiences: next,
                }));
                void refreshHistoryLists();
              }}
              notify={notify}
            />
          ) : null}

          {activeTab === "achievements" ? (
            <AchievementsSectionPanel
              key={`achievements-${revisionNonce}`}
              achievements={data.achievements}
              mongoConfigured={mongoReady}
              onUpdated={(next) => {
                setData((prev) => ({
                  ...prev,
                  achievements: next,
                }));
                void refreshHistoryLists();
              }}
              notify={notify}
            />
          ) : null}

          {activeTab === "socials" ? (
            <SocialsPanel
              key={`socials-${revisionNonce}`}
              socials={data.socials}
              mongoConfigured={mongoReady}
              onUpdated={(next) => {
                setData((prev) => ({
                  ...prev,
                  socials: next,
                }));
                void refreshHistoryLists();
              }}
              notify={notify}
            />
          ) : null}

          {activeTab === "versions" ? (
            <VersionsPanel
              key={`versions-${revisionNonce}`}
              revisions={data.revisions}
              snapshots={data.snapshots}
              mongoConfigured={mongoReady}
              onRestoredAll={refreshAllData}
              notify={notify}
            />
          ) : null}
        </main>
      </div>

      {/* Non-blocking Toast */}
      {toast ? (
        <div
          role="status"
          aria-live="polite"
          className={`fixed right-4 bottom-4 z-50 flex max-w-md items-start gap-3 border px-4 py-3 font-body text-xs shadow-lg ${
            toast.tone === "error"
              ? "border-red-500/50 bg-[var(--bg-subtle)] text-red-400"
              : "border-[var(--accent)] bg-[var(--bg-subtle)] text-[var(--text)]"
          }`}
        >
          <span className="flex-1 leading-relaxed">{toast.message}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
            aria-label="Dismiss notification"
            className="cursor-pointer text-[var(--text-muted)] hover:text-[var(--text)]"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      ) : null}
    </div>
  );
}
