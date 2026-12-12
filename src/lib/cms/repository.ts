import path from "node:path";
import { ObjectId, type Db } from "mongodb";
import {
  PORTFOLIO_CACHE_TAGS,
  getRevisionById,
  getSiteSnapshotById,
  insertSiteSnapshotDoc,
  listRevisions,
  listSiteSnapshots,
  recordRevision,
  revalidatePortfolioCache,
} from "@/lib/cms/revisions";
import { COLLECTIONS, getDb, isMongoConfigured } from "@/lib/db/mongo";
import { getR2Status } from "@/lib/media/r2";
import {
  findLocalImageAsset,
  getLocalSiteConfig,
  isRecordVisible,
  loadLocalAbout,
  loadLocalAchievementsRaw,
  loadLocalExperienceRaw,
  loadLocalPortfolioContent,
  loadLocalProjectsRaw,
  loadLocalSocialsRaw,
  loadLocalStackRaw,
  normalizeWebsiteUrl,
  resolveResumeAsset,
  slugifyKey,
  stripFormattedText,
} from "@/lib/local-fallback";
import type {
  Achievement,
  AdminBootstrapData,
  Experience,
  FeaturedFeedEntry,
  FeaturedItemConfig,
  MediaAssetRecord,
  MediaSlot,
  PortfolioContent,
  Project,
  RevisionScope,
  SiteConfig,
  SiteSettingsData,
  SiteSnapshotRecord,
  SocialLink,
  StackCategory,
  StackSkill,
} from "@/lib/types";

interface SiteSettingsDoc extends SiteSettingsData {
  _id: string;
}

interface SocialDoc extends SocialLink {
  _id?: ObjectId;
  order: number;
  visible: boolean;
  version: number;
  updatedAt: Date;
}

interface SkillCategoryDoc {
  _id?: ObjectId;
  key: string;
  label: string;
  order: number;
  visible: boolean;
  version: number;
  updatedAt: Date;
}

interface SkillDoc extends StackSkill {
  _id?: ObjectId;
  categoryKey: string;
  order: number;
  visible: boolean;
  version: number;
  updatedAt: Date;
}

interface ProjectDoc extends Project {
  _id?: ObjectId;
  visible: boolean;
  version: number;
  updatedAt: Date;
}

interface ExperienceDoc extends Experience {
  _id?: ObjectId;
  slug: string;
  order: number;
  visible: boolean;
  version: number;
  updatedAt: Date;
}

interface AchievementDoc extends Achievement {
  _id?: ObjectId;
  slug: string;
  order: number;
  visible: boolean;
  version: number;
  updatedAt: Date;
}

interface FeaturedItemDoc extends FeaturedItemConfig {
  _id?: ObjectId;
  version: number;
  updatedAt: Date;
}

interface MediaAssetDoc extends Omit<MediaAssetRecord, "id" | "createdAt"> {
  _id?: ObjectId;
  createdAt: Date;
}

interface MutationOptions {
  changeNote?: string;
  skipRevalidate?: boolean;
}

export class CmsNotFoundError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "CmsNotFoundError";
  }
}

export class CmsConflictError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "CmsConflictError";
  }
}

function stripMongoId<T extends { _id?: unknown; version?: unknown; updatedAt?: unknown }>(
  doc: T
): Omit<T, "_id" | "version" | "updatedAt"> {
  const clone = { ...doc };
  delete clone._id;
  delete clone.version;
  delete clone.updatedAt;
  return clone;
}

function serializeMediaAsset(doc: MediaAssetDoc): MediaAssetRecord {
  return {
    id: doc._id ? doc._id.toHexString() : "",
    slot: doc.slot,
    entityKey: doc.entityKey,
    folder: doc.folder,
    objectKey: doc.objectKey,
    bucket: doc.bucket,
    etag: doc.etag,
    version: doc.version,
    url: doc.url,
    resourceType: doc.resourceType,
    mimeType: doc.mimeType,
    format: doc.format,
    width: doc.width,
    height: doc.height,
    bytes: doc.bytes,
    originalFilename: doc.originalFilename,
    label: doc.label,
    createdAt: doc.createdAt.toISOString(),
  };
}

export function buildDefaultSiteSettingsFromLocal(
  rootDir: string = process.cwd()
): SiteSettingsData {
  const local = getLocalSiteConfig(rootDir);
  return {
    identity: {
      name: local.identity.name,
      browserTitle: local.identity.name,
      handle: local.identity.handle,
      designation: local.identity.designation,
      headline: local.identity.headline,
      education: local.identity.education,
      website: local.identity.website,
      availabilityText: local.identity.availabilityText,
      availabilityShow: local.identity.availabilityShow,
    },
    about: {
      paragraphs: local.identity.aboutParagraphs,
    },
    media: {
      avatarUrl: local.assets.avatar.src,
      bannerUrl: local.assets.banner.src,
      bannerStaticUrl: local.assets.banner.staticSrc ?? "",
      resumeUrl: local.contact.resumeExists ? local.contact.resumePath : "",
      faviconUrl: "/favicon.ico",
    },
    contact: {
      email: local.contact.email,
    },
    appearance: {
      defaultTheme: local.appearance.defaultTheme,
      hideUnconfigured: local.appearance.hideUnconfigured,
    },
    integrations: {
      githubUsername: "",
    },
    slot: {
      type: local.slot.type,
      src: local.slot.src,
      title: local.slot.title,
    },
    version: 1,
    updatedAt: new Date().toISOString(),
  };
}

export function normalizeYouTubeEmbedUrl(
  url?: string,
  explicitEmbedUrl?: string
): string | undefined {
  if (explicitEmbedUrl?.trim()) return explicitEmbedUrl.trim();
  const cleanUrl = url?.trim();
  if (!cleanUrl) return undefined;

  try {
    const parsed = new URL(cleanUrl);
    if (parsed.hostname.includes("youtu.be")) {
      const id = parsed.pathname.replace(/^\/+/, "").split("/")[0];
      return id ? `https://www.youtube-nocookie.com/embed/${id}` : undefined;
    }
    if (parsed.hostname.includes("youtube.com")) {
      const watchId = parsed.searchParams.get("v");
      if (watchId) return `https://www.youtube-nocookie.com/embed/${watchId}`;
      const segments = parsed.pathname.split("/").filter(Boolean);
      if (segments[0] === "shorts" || segments[0] === "embed") {
        return segments[1] ? `https://www.youtube-nocookie.com/embed/${segments[1]}` : undefined;
      }
    }
  } catch {
    return undefined;
  }

  return undefined;
}

async function hasScopeRevision(db: Db, scope: RevisionScope): Promise<boolean> {
  const rev = await db
    .collection(COLLECTIONS.revisions)
    .findOne({ scope }, { projection: { _id: 1 } });
  return Boolean(rev);
}

async function isFullySeeded(db: Db): Promise<boolean> {
  const [siteDoc, expCount, achCount, skillCount, projCount] = await Promise.all([
    db
      .collection<SiteSettingsDoc>(COLLECTIONS.siteSettings)
      .findOne({ _id: "default" }, { projection: { _id: 1 } }),
    db.collection(COLLECTIONS.experiences).countDocuments(),
    db.collection(COLLECTIONS.achievements).countDocuments(),
    db.collection(COLLECTIONS.skills).countDocuments(),
    db.collection(COLLECTIONS.projects).countDocuments(),
  ]);
  return Boolean(siteDoc && expCount > 0 && achCount > 0 && skillCount > 0 && projCount > 0);
}

function maybeRevalidate(tags: string[], options?: MutationOptions) {
  if (!options?.skipRevalidate) {
    revalidatePortfolioCache(tags);
  }
}

function buildPublicSiteConfigFromDocs(
  settings: SiteSettingsData,
  socialLinks: SocialLink[],
  rootDir: string = process.cwd()
): SiteConfig {
  const publicDir = path.join(rootDir, "public");
  const localAvatar = findLocalImageAsset(publicDir, "avatar");
  const localBanner = findLocalImageAsset(publicDir, "banner");
  const fallbackResume = resolveResumeAsset(publicDir, "/Rohan_Tewari Resume.pdf");

  const avatarSrc = settings.media.avatarUrl?.trim() || localAvatar.src;
  const bannerSrc = settings.media.bannerUrl?.trim() || localBanner.src;
  const bannerStaticSrc =
    settings.media.bannerStaticUrl?.trim() || localBanner.staticSrc || undefined;

  const resumeConfigured = settings.media.resumeUrl?.trim() || fallbackResume.resumePath;
  const resolvedResume = resolveResumeAsset(publicDir, resumeConfigured);

  const paragraphs =
    settings.about.paragraphs.length > 0
      ? settings.about.paragraphs
      : loadLocalAbout(rootDir).paragraphs;

  return {
    identity: {
      name: settings.identity.name,
      browserTitle: settings.identity.browserTitle?.trim() || settings.identity.name,
      handle: settings.identity.handle,
      designation: settings.identity.designation,
      headline: settings.identity.headline,
      description: stripFormattedText(paragraphs.join(" ")),
      aboutParagraphs: paragraphs,
      education: settings.identity.education,
      website: settings.identity.website,
      websiteUrl: normalizeWebsiteUrl(settings.identity.website),
      availabilityText: settings.identity.availabilityText,
      availabilityShow: settings.identity.availabilityShow,
    },
    socialLinks,
    contact: {
      email: settings.contact.email,
      resumePath: resolvedResume.resumePath,
      resumeExists: resolvedResume.resumeExists,
    },
    appearance: {
      defaultTheme: settings.appearance.defaultTheme,
      hideUnconfigured: settings.appearance.hideUnconfigured,
    },
    integrations: {
      githubUsername: settings.integrations?.githubUsername?.trim() ?? "",
    },
    slot: {
      type: settings.slot.type,
      src: settings.slot.src,
      title: settings.slot.title,
    },
    assets: {
      avatar: {
        src: avatarSrc,
        isPlaceholder: avatarSrc ? avatarSrc.includes("placeholder") : true,
      },
      banner: {
        src: bannerSrc,
        staticSrc: bannerStaticSrc,
        isPlaceholder: bannerSrc ? bannerSrc.includes("placeholder") : true,
      },
      favicon: {
        src: settings.media.faviconUrl?.trim() || "/favicon.ico",
        isPlaceholder: false,
      },
    },
    turnstileSiteKey: process.env.TURNSTILE_SITE_KEY?.trim() ?? "",
  };
}

export async function readLiveSiteConfig(): Promise<SiteConfig> {
  if (!isMongoConfigured()) {
    return getLocalSiteConfig();
  }

  const db = await getDb();
  const siteDoc = await db
    .collection<SiteSettingsDoc>(COLLECTIONS.siteSettings)
    .findOne({ _id: "default" });

  if (!siteDoc) {
    return getLocalSiteConfig();
  }

  const [socialDocs, hasSocialsRev] = await Promise.all([
    db.collection<SocialDoc>(COLLECTIONS.socials).find({}).sort({ order: 1, key: 1 }).toArray(),
    hasScopeRevision(db, "socials"),
  ]);

  const socials: SocialLink[] =
    socialDocs.length > 0 || hasSocialsRev
      ? socialDocs
          .filter((item) => isRecordVisible(item))
          .map((item) => ({
            key: item.key,
            label: item.label,
            url: item.url,
            icon: item.icon || item.key,
            order: item.order,
            visible: item.visible,
          }))
      : loadLocalSocialsRaw().filter((item) => isRecordVisible(item));

  return buildPublicSiteConfigFromDocs(siteDoc, socials);
}

export async function readLivePortfolioContent(): Promise<PortfolioContent> {
  if (!isMongoConfigured()) {
    return loadLocalPortfolioContent();
  }

  const db = await getDb();

  const [
    projectDocs,
    expDocs,
    achDocs,
    catDocs,
    skillDocs,
    featuredDocs,
    hasProjectsRev,
    hasExpRev,
    hasAchRev,
    hasSkillsRev,
    hasFeaturedRev,
  ] = await Promise.all([
    db.collection<ProjectDoc>(COLLECTIONS.projects).find({}).sort({ order: 1, name: 1 }).toArray(),
    db
      .collection<ExperienceDoc>(COLLECTIONS.experiences)
      .find({})
      .sort({ order: 1, start: -1 })
      .toArray(),
    db
      .collection<AchievementDoc>(COLLECTIONS.achievements)
      .find({})
      .sort({ order: 1, year: -1 })
      .toArray(),
    db
      .collection<SkillCategoryDoc>(COLLECTIONS.skillCategories)
      .find({})
      .sort({ order: 1, key: 1 })
      .toArray(),
    db.collection<SkillDoc>(COLLECTIONS.skills).find({}).sort({ order: 1, key: 1 }).toArray(),
    db
      .collection<FeaturedItemDoc>(COLLECTIONS.featuredItems)
      .find({})
      .sort({ order: 1, slug: 1 })
      .toArray(),
    hasScopeRevision(db, "project"),
    hasScopeRevision(db, "experience"),
    hasScopeRevision(db, "achievement"),
    hasScopeRevision(db, "skills"),
    hasScopeRevision(db, "featured"),
  ]);

  const allProjects: Project[] =
    projectDocs.length > 0 || hasProjectsRev
      ? projectDocs
          .filter((item) => isRecordVisible(item))
          .map((doc) => stripMongoId(doc) as Project)
      : loadLocalProjectsRaw().filter((item) => isRecordVisible(item));

  const experience: Experience[] =
    expDocs.length > 0 || hasExpRev
      ? expDocs
          .filter((item) => isRecordVisible(item))
          .map((doc) => stripMongoId(doc) as Experience)
      : loadLocalExperienceRaw().filter((item) => isRecordVisible(item));

  const achievements: Achievement[] =
    achDocs.length > 0 || hasAchRev
      ? achDocs
          .filter((item) => isRecordVisible(item))
          .map((doc) => stripMongoId(doc) as Achievement)
      : loadLocalAchievementsRaw().filter((item) => isRecordVisible(item));

  let stack: StackCategory[];
  if (catDocs.length > 0 || skillDocs.length > 0 || hasSkillsRev) {
    stack = catDocs
      .filter((cat) => isRecordVisible(cat))
      .map((cat) => {
        const items = skillDocs
          .filter((skill) => skill.categoryKey === cat.key && isRecordVisible(skill))
          .map((skill) => ({
            key: skill.key,
            label: skill.label,
            icon: skill.icon,
            order: skill.order,
            visible: skill.visible,
          }));
        return {
          key: cat.key,
          label: cat.label,
          order: cat.order,
          visible: cat.visible,
          items,
        };
      })
      .filter((cat) => cat.items.length > 0);
  } else {
    stack = loadLocalStackRaw()
      .filter((cat) => isRecordVisible(cat))
      .map((cat) => ({ ...cat, items: cat.items.filter((item) => isRecordVisible(item)) }))
      .filter((cat) => cat.items.length > 0);
  }

  const featuredProjects = allProjects.filter((project) => project.featured);
  let featuredFeed: FeaturedFeedEntry[] = [];

  if (featuredDocs.length > 0 || hasFeaturedRev) {
    const projectMap = new Map(allProjects.map((proj) => [proj.slug, proj]));
    const expMap = new Map(experience.map((exp) => [exp.slug ?? "", exp]));

    for (const item of featuredDocs) {
      if (!isRecordVisible(item)) continue;

      if (item.kind === "project") {
        const proj = item.refSlug ? projectMap.get(item.refSlug) : undefined;
        if (proj) {
          featuredFeed.push({
            slug: item.slug,
            kind: "project",
            order: item.order,
            project: proj,
          });
        }
      } else if (item.kind === "experience") {
        const exp = item.refSlug ? expMap.get(item.refSlug) : undefined;
        if (exp) {
          featuredFeed.push({
            slug: item.slug,
            kind: "experience",
            order: item.order,
            experience: exp,
          });
        }
      } else if (item.title) {
        featuredFeed.push({
          slug: item.slug,
          kind: item.kind,
          order: item.order,
          title: item.title,
          subtitle: item.subtitle,
          summary: item.summary,
          url: item.url,
          embedUrl:
            item.kind === "youtube"
              ? normalizeYouTubeEmbedUrl(item.url, item.embedUrl)
              : item.embedUrl,
          thumbnail: item.thumbnail,
          tags: item.tags,
        });
      }
    }
  } else {
    featuredFeed = featuredProjects.map((project, idx) => ({
      slug: `project-${project.slug}`,
      kind: "project",
      order: idx + 1,
      project,
    }));
  }

  return {
    allProjects,
    featuredProjects,
    featuredFeed,
    experience,
    achievements,
    stack,
  };
}

/* ─────────────────────────── Admin Read / Write Operations ─────────────────────────── */

export async function getSiteSettingsAdmin(): Promise<SiteSettingsData> {
  if (!isMongoConfigured()) {
    return buildDefaultSiteSettingsFromLocal();
  }
  const db = await getDb();
  const doc = await db
    .collection<SiteSettingsDoc>(COLLECTIONS.siteSettings)
    .findOne({ _id: "default" });

  if (!doc) {
    return buildDefaultSiteSettingsFromLocal();
  }

  const clean = { ...doc } as Record<string, unknown>;
  delete clean._id;
  return {
    ...(clean as unknown as SiteSettingsData),
    identity: {
      ...(clean.identity as SiteSettingsData["identity"]),
      browserTitle:
        (clean.identity as { browserTitle?: unknown } | undefined)?.browserTitle
          ?.toString()
          .trim() || (clean.identity as { name: string }).name,
    },
    media: {
      ...(clean.media as SiteSettingsData["media"]),
      faviconUrl:
        (clean.media as { faviconUrl?: unknown } | undefined)?.faviconUrl?.toString().trim() ||
        "/favicon.ico",
    },
    integrations: {
      githubUsername:
        (clean.integrations as { githubUsername?: unknown } | undefined)?.githubUsername
          ?.toString()
          .trim() ?? "",
    },
  };
}

export interface SiteSettingsPatchInput {
  identity?: Partial<SiteSettingsData["identity"]>;
  about?: Partial<SiteSettingsData["about"]>;
  media?: Partial<SiteSettingsData["media"]>;
  contact?: Partial<SiteSettingsData["contact"]>;
  appearance?: Partial<SiteSettingsData["appearance"]>;
  integrations?: Partial<SiteSettingsData["integrations"]>;
  slot?: Partial<SiteSettingsData["slot"]>;
}

export async function updateSiteSettingsAdmin(
  patch: SiteSettingsPatchInput,
  options?: MutationOptions
): Promise<SiteSettingsData> {
  const db = await getDb();
  const existingDoc = await db
    .collection<SiteSettingsDoc>(COLLECTIONS.siteSettings)
    .findOne({ _id: "default" });

  const current = existingDoc
    ? (stripMongoId(existingDoc) as Omit<SiteSettingsData, "version" | "updatedAt">)
    : buildDefaultSiteSettingsFromLocal();

  const nextVersion = (existingDoc?.version ?? 0) + 1;
  const nextData: SiteSettingsData = {
    identity: {
      ...current.identity,
      browserTitle: current.identity.browserTitle ?? current.identity.name,
      ...patch.identity,
    },
    about: {
      paragraphs: patch.about?.paragraphs ?? current.about.paragraphs,
    },
    media: {
      ...current.media,
      faviconUrl: current.media.faviconUrl ?? "/favicon.ico",
      ...patch.media,
    },
    contact: { ...current.contact, ...patch.contact },
    appearance: { ...current.appearance, ...patch.appearance },
    integrations: {
      githubUsername: current.integrations?.githubUsername ?? "",
      ...patch.integrations,
    },
    slot: { ...current.slot, ...patch.slot },
    version: nextVersion,
    updatedAt: new Date().toISOString(),
  };

  await db
    .collection<SiteSettingsDoc>(COLLECTIONS.siteSettings)
    .updateOne({ _id: "default" }, { $set: nextData }, { upsert: true });

  await recordRevision(db, {
    scope: "site_settings",
    entityKey: "default",
    snapshot: nextData,
    changeNote: options?.changeNote ?? "Updated site settings",
  });

  maybeRevalidate([PORTFOLIO_CACHE_TAGS.site, PORTFOLIO_CACHE_TAGS.socials], options);
  return nextData;
}

/* ─────────────────────────── Socials Admin ─────────────────────────── */

export async function listSocialsAdmin(): Promise<SocialLink[]> {
  if (!isMongoConfigured()) {
    return loadLocalSocialsRaw();
  }
  const db = await getDb();
  const docs = await db
    .collection<SocialDoc>(COLLECTIONS.socials)
    .find({})
    .sort({ order: 1, key: 1 })
    .toArray();
  if (docs.length === 0 && !(await hasScopeRevision(db, "socials"))) {
    return loadLocalSocialsRaw();
  }
  return docs.map((doc) => stripMongoId(doc) as SocialLink);
}

async function persistSocialsSnapshot(
  db: Db,
  socials: SocialLink[],
  options?: MutationOptions
): Promise<SocialLink[]> {
  const now = new Date();
  const col = db.collection<SocialDoc>(COLLECTIONS.socials);
  const existing = await col.find({}).toArray();
  const prevVersionMap = new Map(existing.map((doc) => [doc.key, doc.version ?? 0]));

  await col.deleteMany({});
  const docs: SocialDoc[] = socials.map((item, idx) => ({
    key: item.key,
    label: item.label,
    url: item.url,
    icon: item.icon || item.key,
    order: item.order ?? idx + 1,
    visible: isRecordVisible(item),
    version: (prevVersionMap.get(item.key) ?? 0) + 1,
    updatedAt: now,
  }));

  if (docs.length > 0) {
    await col.insertMany(docs);
  }

  const snapshot = docs.map((doc) => stripMongoId(doc) as SocialLink);
  await recordRevision(db, {
    scope: "socials",
    entityKey: "all",
    snapshot,
    changeNote: options?.changeNote ?? "Updated social links",
  });

  maybeRevalidate([PORTFOLIO_CACHE_TAGS.socials, PORTFOLIO_CACHE_TAGS.site], options);
  return snapshot;
}

export async function replaceSocialsAdmin(
  items: SocialLink[],
  options?: MutationOptions
): Promise<SocialLink[]> {
  const db = await getDb();
  const seen = new Set<string>();
  const normalized: SocialLink[] = items.map((item, idx) => {
    if (seen.has(item.key)) {
      throw new CmsConflictError(`Duplicate social key "${item.key}".`);
    }
    seen.add(item.key);
    return {
      key: item.key,
      label: item.label,
      url: item.url,
      icon: item.icon || item.key,
      order: item.order ?? idx + 1,
      visible: isRecordVisible(item),
    };
  });

  return persistSocialsSnapshot(db, normalized, options);
}

export async function upsertSocialAdmin(
  item: SocialLink,
  options?: MutationOptions
): Promise<SocialLink[]> {
  const db = await getDb();
  const current = await listSocialsAdmin();
  const idx = current.findIndex((s) => s.key === item.key);
  const nextItem: SocialLink = {
    key: item.key,
    label: item.label,
    url: item.url,
    icon: item.icon || item.key,
    order: item.order ?? (idx >= 0 ? (current[idx].order ?? idx + 1) : current.length + 1),
    visible: isRecordVisible(item),
  };

  if (idx >= 0) {
    current[idx] = nextItem;
  } else {
    current.push(nextItem);
  }

  current.sort((a, b) => (a.order ?? 0) - (b.order ?? 0) || a.key.localeCompare(b.key));
  return persistSocialsSnapshot(
    db,
    current,
    options ?? { changeNote: `${idx >= 0 ? "Updated" : "Added"} social "${item.key}"` }
  );
}

export async function deleteSocialAdmin(
  key: string,
  options?: MutationOptions
): Promise<SocialLink[]> {
  const db = await getDb();
  const current = await listSocialsAdmin();
  const filtered = current.filter((item) => item.key !== key);
  if (filtered.length === current.length) {
    throw new CmsNotFoundError(`Social link "${key}" not found.`);
  }
  return persistSocialsSnapshot(db, filtered, options ?? { changeNote: `Deleted social "${key}"` });
}

/* ─────────────────────────── Skills & Categories Admin (Tickboxes) ─────────────────────────── */

export async function listSkillsAdmin(): Promise<StackCategory[]> {
  if (!isMongoConfigured()) {
    return loadLocalStackRaw();
  }
  const db = await getDb();
  const [catDocs, skillDocs] = await Promise.all([
    db
      .collection<SkillCategoryDoc>(COLLECTIONS.skillCategories)
      .find({})
      .sort({ order: 1, key: 1 })
      .toArray(),
    db.collection<SkillDoc>(COLLECTIONS.skills).find({}).sort({ order: 1, key: 1 }).toArray(),
  ]);

  if (catDocs.length === 0 && skillDocs.length === 0 && !(await hasScopeRevision(db, "skills"))) {
    return loadLocalStackRaw();
  }

  return catDocs.map((cat) => ({
    key: cat.key,
    label: cat.label,
    order: cat.order,
    visible: isRecordVisible(cat),
    items: skillDocs
      .filter((skill) => skill.categoryKey === cat.key)
      .map((skill) => ({
        key: skill.key,
        label: skill.label,
        icon: skill.icon,
        order: skill.order,
        visible: isRecordVisible(skill),
      })),
  }));
}

async function persistStackSnapshot(
  db: Db,
  stack: StackCategory[],
  options?: MutationOptions
): Promise<StackCategory[]> {
  const now = new Date();
  const catCol = db.collection<SkillCategoryDoc>(COLLECTIONS.skillCategories);
  const skillCol = db.collection<SkillDoc>(COLLECTIONS.skills);

  const [prevCats, prevSkills] = await Promise.all([
    catCol.find({}).toArray(),
    skillCol.find({}).toArray(),
  ]);
  const prevCatVersion = new Map(prevCats.map((c) => [c.key, c.version ?? 0]));
  const prevSkillVersion = new Map(prevSkills.map((s) => [s.key, s.version ?? 0]));

  await Promise.all([catCol.deleteMany({}), skillCol.deleteMany({})]);

  const catDocs: SkillCategoryDoc[] = [];
  const skillDocs: SkillDoc[] = [];

  for (const [catIdx, category] of stack.entries()) {
    catDocs.push({
      key: category.key,
      label: category.label,
      order: category.order ?? catIdx + 1,
      visible: isRecordVisible(category),
      version: (prevCatVersion.get(category.key) ?? 0) + 1,
      updatedAt: now,
    });

    for (const [skillIdx, item] of category.items.entries()) {
      skillDocs.push({
        categoryKey: category.key,
        key: item.key,
        label: item.label,
        ...(item.icon ? { icon: item.icon } : {}),
        order: item.order ?? skillIdx + 1,
        visible: isRecordVisible(item),
        version: (prevSkillVersion.get(item.key) ?? 0) + 1,
        updatedAt: now,
      });
    }
  }

  if (catDocs.length > 0) await catCol.insertMany(catDocs);
  if (skillDocs.length > 0) await skillCol.insertMany(skillDocs);

  const snapshot: StackCategory[] = catDocs.map((cat) => ({
    key: cat.key,
    label: cat.label,
    order: cat.order,
    visible: cat.visible,
    items: skillDocs
      .filter((s) => s.categoryKey === cat.key)
      .map((s) => ({
        key: s.key,
        label: s.label,
        ...(s.icon ? { icon: s.icon } : {}),
        order: s.order,
        visible: s.visible,
      })),
  }));

  await recordRevision(db, {
    scope: "skills",
    entityKey: "all",
    snapshot,
    changeNote: options?.changeNote ?? "Updated skills and visibility",
  });

  maybeRevalidate([PORTFOLIO_CACHE_TAGS.skills], options);
  return snapshot;
}

export async function replaceStackAdmin(
  categories: StackCategory[],
  options?: MutationOptions
): Promise<StackCategory[]> {
  const db = await getDb();
  const seenCats = new Set<string>();
  const seenSkills = new Set<string>();

  for (const category of categories) {
    if (seenCats.has(category.key)) {
      throw new CmsConflictError(`Duplicate category key "${category.key}".`);
    }
    seenCats.add(category.key);
    for (const skill of category.items) {
      if (seenSkills.has(skill.key)) {
        throw new CmsConflictError(`Duplicate skill key "${skill.key}".`);
      }
      seenSkills.add(skill.key);
    }
  }

  return persistStackSnapshot(db, categories, options);
}

export async function upsertSkillAdmin(
  input: {
    categoryKey: string;
    categoryLabel?: string;
    key: string;
    label: string;
    icon?: string;
    order?: number;
    visible: boolean;
  },
  options?: MutationOptions
): Promise<StackCategory[]> {
  const db = await getDb();
  const stack = await listSkillsAdmin();

  let targetCategory = stack.find((cat) => cat.key === input.categoryKey);
  if (!targetCategory) {
    targetCategory = {
      key: input.categoryKey,
      label: input.categoryLabel ?? input.categoryKey,
      order: stack.length + 1,
      visible: true,
      items: [],
    };
    stack.push(targetCategory);
  }

  // Ensure skill doesn't duplicate under another category
  for (const cat of stack) {
    cat.items = cat.items.filter((item) => item.key !== input.key);
  }

  targetCategory.items.push({
    key: input.key,
    label: input.label,
    ...(input.icon ? { icon: input.icon } : {}),
    order: input.order ?? targetCategory.items.length + 1,
    visible: input.visible,
  });

  targetCategory.items.sort(
    (a, b) => (a.order ?? 0) - (b.order ?? 0) || a.key.localeCompare(b.key)
  );
  return persistStackSnapshot(
    db,
    stack,
    options ?? { changeNote: `Upserted skill "${input.key}" (visible=${input.visible})` }
  );
}

export async function patchSkillAdmin(
  skillKey: string,
  patch: {
    categoryKey?: string;
    label?: string;
    icon?: string | null;
    order?: number;
    visible?: boolean;
  },
  options?: MutationOptions
): Promise<StackCategory[]> {
  const db = await getDb();
  const stack = await listSkillsAdmin();

  let foundSkill: StackSkill | undefined;
  let sourceCategory: StackCategory | undefined;

  for (const cat of stack) {
    const match = cat.items.find((item) => item.key === skillKey);
    if (match) {
      foundSkill = match;
      sourceCategory = cat;
      break;
    }
  }

  if (!foundSkill || !sourceCategory) {
    throw new CmsNotFoundError(`Skill "${skillKey}" not found.`);
  }

  const updatedSkill: StackSkill = {
    key: foundSkill.key,
    label: patch.label ?? foundSkill.label,
    icon: patch.icon === null ? undefined : (patch.icon ?? foundSkill.icon),
    order: patch.order ?? foundSkill.order,
    visible: patch.visible ?? isRecordVisible(foundSkill),
  };

  if (patch.categoryKey && patch.categoryKey !== sourceCategory.key) {
    sourceCategory.items = sourceCategory.items.filter((item) => item.key !== skillKey);
    let nextCategory = stack.find((cat) => cat.key === patch.categoryKey);
    if (!nextCategory) {
      nextCategory = {
        key: patch.categoryKey,
        label: patch.categoryKey,
        order: stack.length + 1,
        visible: true,
        items: [],
      };
      stack.push(nextCategory);
    }
    nextCategory.items.push(updatedSkill);
    nextCategory.items.sort(
      (a, b) => (a.order ?? 0) - (b.order ?? 0) || a.key.localeCompare(b.key)
    );
  } else {
    const idx = sourceCategory.items.findIndex((item) => item.key === skillKey);
    sourceCategory.items[idx] = updatedSkill;
    sourceCategory.items.sort(
      (a, b) => (a.order ?? 0) - (b.order ?? 0) || a.key.localeCompare(b.key)
    );
  }

  const noteParts: string[] = [];
  if (patch.visible !== undefined) {
    noteParts.push(`visible=${patch.visible}`);
  }
  if (patch.label !== undefined) {
    noteParts.push(`label="${patch.label}"`);
  }

  return persistStackSnapshot(
    db,
    stack,
    options ?? {
      changeNote: `Updated skill "${skillKey}"${noteParts.length > 0 ? ` (${noteParts.join(", ")})` : ""}`,
    }
  );
}

export async function deleteSkillAdmin(
  skillKey: string,
  options?: MutationOptions
): Promise<StackCategory[]> {
  const db = await getDb();
  const stack = await listSkillsAdmin();
  let removed = false;
  for (const cat of stack) {
    const before = cat.items.length;
    cat.items = cat.items.filter((item) => item.key !== skillKey);
    if (cat.items.length < before) removed = true;
  }
  if (!removed) {
    throw new CmsNotFoundError(`Skill "${skillKey}" not found.`);
  }
  return persistStackSnapshot(db, stack, options ?? { changeNote: `Deleted skill "${skillKey}"` });
}

/* ─────────────────────────── Projects Admin ─────────────────────────── */

export async function listProjectsAdmin(): Promise<Project[]> {
  if (!isMongoConfigured()) {
    return loadLocalProjectsRaw();
  }
  const db = await getDb();
  const docs = await db
    .collection<ProjectDoc>(COLLECTIONS.projects)
    .find({})
    .sort({ order: 1, name: 1 })
    .toArray();
  if (docs.length === 0 && !(await hasScopeRevision(db, "project"))) {
    return loadLocalProjectsRaw();
  }
  return docs.map((doc) => stripMongoId(doc) as Project);
}

export async function getProjectAdmin(slug: string): Promise<Project | null> {
  const all = await listProjectsAdmin();
  return all.find((project) => project.slug === slug) ?? null;
}

async function ensureLocalProjectsBaselineIfUnseeded(db: Db, excludingSlug?: string) {
  const col = db.collection<ProjectDoc>(COLLECTIONS.projects);
  const existingCount = await col.countDocuments();
  if (existingCount > 0 || (await hasScopeRevision(db, "project"))) {
    return;
  }

  const now = new Date();
  const localProjects = loadLocalProjectsRaw().filter((item) => item.slug !== excludingSlug);
  if (localProjects.length === 0) return;

  await col.insertMany(
    localProjects.map((item) => ({
      ...item,
      visible: isRecordVisible(item),
      version: 1,
      updatedAt: now,
    }))
  );
  for (const item of localProjects) {
    await recordRevision(db, {
      scope: "project",
      entityKey: item.slug,
      snapshot: item,
      changeNote: `Auto-imported baseline from content/projects/${item.slug}.json`,
    });
  }
}

export async function upsertProjectAdmin(
  project: Project,
  options?: MutationOptions & { syncFeatured?: boolean; skipBaselineSeed?: boolean }
): Promise<Project> {
  const db = await getDb();
  if (!options?.skipBaselineSeed) {
    await ensureLocalProjectsBaselineIfUnseeded(db, project.slug);
  }
  const col = db.collection<ProjectDoc>(COLLECTIONS.projects);
  const existing = await col.findOne({ slug: project.slug });

  const normalized: Project = {
    ...project,
    visible: isRecordVisible(project),
  };
  delete normalized.hidden;

  const doc: ProjectDoc = {
    ...normalized,
    visible: normalized.visible ?? true,
    version: (existing?.version ?? 0) + 1,
    updatedAt: new Date(),
  };

  await col.replaceOne({ slug: project.slug }, doc, { upsert: true });

  await recordRevision(db, {
    scope: "project",
    entityKey: project.slug,
    snapshot: normalized,
    changeNote:
      options?.changeNote ?? `${existing ? "Updated" : "Created"} project "${project.slug}"`,
  });

  if (options?.syncFeatured !== false) {
    const featuredCol = db.collection<FeaturedItemDoc>(COLLECTIONS.featuredItems);
    const linked = await featuredCol.findOne({ kind: "project", refSlug: project.slug });
    if (normalized.featured && !linked) {
      await featuredCol.insertOne({
        slug: `project-${project.slug}`,
        kind: "project",
        refSlug: project.slug,
        order: normalized.order,
        visible: normalized.visible ?? true,
        version: 1,
        updatedAt: new Date(),
      });
    } else if (linked && linked.visible !== normalized.featured) {
      await featuredCol.updateOne(
        { slug: linked.slug },
        {
          $set: {
            visible: normalized.featured && (normalized.visible ?? true),
            updatedAt: new Date(),
          },
          $inc: { version: 1 },
        }
      );
    }
  }

  maybeRevalidate([PORTFOLIO_CACHE_TAGS.projects, PORTFOLIO_CACHE_TAGS.featured], options);
  return normalized;
}

export async function deleteProjectAdmin(slug: string, options?: MutationOptions): Promise<void> {
  const db = await getDb();
  const col = db.collection<ProjectDoc>(COLLECTIONS.projects);
  const existing = await col.findOne({ slug });
  if (!existing) {
    throw new CmsNotFoundError(`Project "${slug}" not found.`);
  }

  await col.deleteOne({ slug });
  await recordRevision(db, {
    scope: "project",
    entityKey: slug,
    snapshot: { deleted: true, slug, previous: stripMongoId(existing) },
    changeNote: options?.changeNote ?? `Deleted project "${slug}"`,
  });

  maybeRevalidate([PORTFOLIO_CACHE_TAGS.projects, PORTFOLIO_CACHE_TAGS.featured], options);
}

/* ─────────────────────────── Experience Admin ─────────────────────────── */

export async function listExperiencesAdmin(): Promise<Experience[]> {
  if (!isMongoConfigured()) {
    return loadLocalExperienceRaw();
  }
  const db = await getDb();
  const docs = await db
    .collection<ExperienceDoc>(COLLECTIONS.experiences)
    .find({})
    .sort({ order: 1, start: -1 })
    .toArray();
  if (docs.length === 0 && !(await hasScopeRevision(db, "experience"))) {
    return loadLocalExperienceRaw();
  }
  return docs.map((doc) => stripMongoId(doc) as Experience);
}

async function persistExperiencesSnapshot(
  db: Db,
  items: Experience[],
  options?: MutationOptions
): Promise<Experience[]> {
  const now = new Date();
  const col = db.collection<ExperienceDoc>(COLLECTIONS.experiences);
  const prev = await col.find({}).toArray();
  const prevVersions = new Map(prev.map((d) => [d.slug, d.version ?? 0]));

  await col.deleteMany({});
  const seen = new Set<string>();
  const docs: ExperienceDoc[] = items.map((item, idx) => {
    const slug = item.slug ?? slugifyKey(`${item.org}-${item.start}-${idx}`);
    if (seen.has(slug)) {
      throw new CmsConflictError(`Duplicate experience slug "${slug}".`);
    }
    seen.add(slug);
    return {
      ...item,
      slug,
      order: item.order ?? idx + 1,
      visible: isRecordVisible(item),
      version: (prevVersions.get(slug) ?? 0) + 1,
      updatedAt: now,
    };
  });

  if (docs.length > 0) {
    await col.insertMany(docs);
  }

  const snapshot = docs.map((d) => stripMongoId(d) as Experience);
  await recordRevision(db, {
    scope: "experience",
    entityKey: "all",
    snapshot,
    changeNote: options?.changeNote ?? "Updated experience entries",
  });

  maybeRevalidate([PORTFOLIO_CACHE_TAGS.experience, PORTFOLIO_CACHE_TAGS.featured], options);
  return snapshot;
}

export async function replaceExperiencesAdmin(
  items: Experience[],
  options?: MutationOptions
): Promise<Experience[]> {
  const db = await getDb();
  return persistExperiencesSnapshot(db, items, options);
}

export async function upsertExperienceAdmin(
  item: Experience,
  options?: MutationOptions
): Promise<Experience[]> {
  const db = await getDb();
  const list = await listExperiencesAdmin();
  const slug = item.slug ?? slugifyKey(`${item.org}-${item.start}`);
  const nextItem: Experience = {
    ...item,
    slug,
    order: item.order ?? list.length + 1,
    visible: isRecordVisible(item),
  };

  const idx = list.findIndex((entry) => entry.slug === slug);
  if (idx >= 0) {
    nextItem.order = item.order ?? list[idx].order ?? idx + 1;
    list[idx] = nextItem;
  } else {
    list.push(nextItem);
  }

  list.sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  return persistExperiencesSnapshot(
    db,
    list,
    options ?? { changeNote: `${idx >= 0 ? "Updated" : "Added"} experience "${slug}"` }
  );
}

export async function deleteExperienceAdmin(
  slug: string,
  options?: MutationOptions
): Promise<Experience[]> {
  const db = await getDb();
  const list = await listExperiencesAdmin();
  const filtered = list.filter((entry) => entry.slug !== slug);
  if (filtered.length === list.length) {
    throw new CmsNotFoundError(`Experience "${slug}" not found.`);
  }
  return persistExperiencesSnapshot(
    db,
    filtered,
    options ?? { changeNote: `Deleted experience "${slug}"` }
  );
}

/* ─────────────────────────── Achievements Admin ─────────────────────────── */

export async function listAchievementsAdmin(): Promise<Achievement[]> {
  if (!isMongoConfigured()) {
    return loadLocalAchievementsRaw();
  }
  const db = await getDb();
  const docs = await db
    .collection<AchievementDoc>(COLLECTIONS.achievements)
    .find({})
    .sort({ order: 1, year: -1 })
    .toArray();
  if (docs.length === 0 && !(await hasScopeRevision(db, "achievement"))) {
    return loadLocalAchievementsRaw();
  }
  return docs.map((doc) => stripMongoId(doc) as Achievement);
}

async function persistAchievementsSnapshot(
  db: Db,
  items: Achievement[],
  options?: MutationOptions
): Promise<Achievement[]> {
  const now = new Date();
  const col = db.collection<AchievementDoc>(COLLECTIONS.achievements);
  const prev = await col.find({}).toArray();
  const prevVersions = new Map(prev.map((d) => [d.slug, d.version ?? 0]));

  await col.deleteMany({});
  const seen = new Set<string>();
  const docs: AchievementDoc[] = items.map((item, idx) => {
    const slug = item.slug ?? slugifyKey(`${item.title}-${item.year ?? idx}`);
    if (seen.has(slug)) {
      throw new CmsConflictError(`Duplicate achievement slug "${slug}".`);
    }
    seen.add(slug);
    return {
      ...item,
      slug,
      order: item.order ?? idx + 1,
      visible: isRecordVisible(item),
      version: (prevVersions.get(slug) ?? 0) + 1,
      updatedAt: now,
    };
  });

  if (docs.length > 0) {
    await col.insertMany(docs);
  }

  const snapshot = docs.map((d) => stripMongoId(d) as Achievement);
  await recordRevision(db, {
    scope: "achievement",
    entityKey: "all",
    snapshot,
    changeNote: options?.changeNote ?? "Updated achievements",
  });

  maybeRevalidate([PORTFOLIO_CACHE_TAGS.achievements], options);
  return snapshot;
}

export async function replaceAchievementsAdmin(
  items: Achievement[],
  options?: MutationOptions
): Promise<Achievement[]> {
  const db = await getDb();
  return persistAchievementsSnapshot(db, items, options);
}

export async function upsertAchievementAdmin(
  item: Achievement,
  options?: MutationOptions
): Promise<Achievement[]> {
  const db = await getDb();
  const list = await listAchievementsAdmin();
  const slug = item.slug ?? slugifyKey(`${item.title}-${item.year ?? "entry"}`);
  const nextItem: Achievement = {
    ...item,
    slug,
    order: item.order ?? list.length + 1,
    visible: isRecordVisible(item),
  };

  const idx = list.findIndex((entry) => entry.slug === slug);
  if (idx >= 0) {
    nextItem.order = item.order ?? list[idx].order ?? idx + 1;
    list[idx] = nextItem;
  } else {
    list.push(nextItem);
  }

  list.sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  return persistAchievementsSnapshot(
    db,
    list,
    options ?? { changeNote: `${idx >= 0 ? "Updated" : "Added"} achievement "${slug}"` }
  );
}

export async function deleteAchievementAdmin(
  slug: string,
  options?: MutationOptions
): Promise<Achievement[]> {
  const db = await getDb();
  const list = await listAchievementsAdmin();
  const filtered = list.filter((entry) => entry.slug !== slug);
  if (filtered.length === list.length) {
    throw new CmsNotFoundError(`Achievement "${slug}" not found.`);
  }
  return persistAchievementsSnapshot(
    db,
    filtered,
    options ?? { changeNote: `Deleted achievement "${slug}"` }
  );
}

/* ─────────────────────────── Polymorphic Featured Admin ─────────────────────────── */

export async function listFeaturedItemsAdmin(): Promise<FeaturedItemConfig[]> {
  if (!isMongoConfigured()) {
    return loadLocalProjectsRaw()
      .filter((p) => p.featured)
      .map((p, idx) => ({
        slug: `project-${p.slug}`,
        kind: "project",
        refSlug: p.slug,
        order: idx + 1,
        visible: isRecordVisible(p),
      }));
  }

  const db = await getDb();
  const docs = await db
    .collection<FeaturedItemDoc>(COLLECTIONS.featuredItems)
    .find({})
    .sort({ order: 1, slug: 1 })
    .toArray();

  if (docs.length === 0 && !(await hasScopeRevision(db, "featured"))) {
    return loadLocalProjectsRaw()
      .filter((p) => p.featured)
      .map((p, idx) => ({
        slug: `project-${p.slug}`,
        kind: "project",
        refSlug: p.slug,
        order: idx + 1,
        visible: isRecordVisible(p),
      }));
  }

  return docs.map((doc) => stripMongoId(doc) as FeaturedItemConfig);
}

async function persistFeaturedSnapshot(
  db: Db,
  items: FeaturedItemConfig[],
  options?: MutationOptions
): Promise<FeaturedItemConfig[]> {
  const now = new Date();
  const col = db.collection<FeaturedItemDoc>(COLLECTIONS.featuredItems);
  const prev = await col.find({}).toArray();
  const prevVersions = new Map(prev.map((d) => [d.slug, d.version ?? 0]));

  await col.deleteMany({});
  const seen = new Set<string>();
  const docs: FeaturedItemDoc[] = items.map((item, idx) => {
    if (seen.has(item.slug)) {
      throw new CmsConflictError(`Duplicate featured slug "${item.slug}".`);
    }
    seen.add(item.slug);
    return {
      ...item,
      order: item.order ?? idx + 1,
      visible: item.visible ?? true,
      version: (prevVersions.get(item.slug) ?? 0) + 1,
      updatedAt: now,
    };
  });

  if (docs.length > 0) {
    await col.insertMany(docs);
  }

  const snapshot = docs.map((d) => stripMongoId(d) as FeaturedItemConfig);
  await recordRevision(db, {
    scope: "featured",
    entityKey: "all",
    snapshot,
    changeNote: options?.changeNote ?? "Updated featured items",
  });

  maybeRevalidate([PORTFOLIO_CACHE_TAGS.featured], options);
  return snapshot;
}

export async function replaceFeaturedItemsAdmin(
  items: FeaturedItemConfig[],
  options?: MutationOptions
): Promise<FeaturedItemConfig[]> {
  const db = await getDb();
  return persistFeaturedSnapshot(db, items, options);
}

export async function upsertFeaturedItemAdmin(
  item: FeaturedItemConfig,
  options?: MutationOptions
): Promise<FeaturedItemConfig[]> {
  const db = await getDb();
  const list = await listFeaturedItemsAdmin();
  const idx = list.findIndex((entry) => entry.slug === item.slug);
  if (idx >= 0) {
    list[idx] = item;
  } else {
    list.push(item);
  }

  list.sort((a, b) => a.order - b.order || a.slug.localeCompare(b.slug));
  return persistFeaturedSnapshot(
    db,
    list,
    options ?? { changeNote: `${idx >= 0 ? "Updated" : "Added"} featured item "${item.slug}"` }
  );
}

export async function deleteFeaturedItemAdmin(
  slug: string,
  options?: MutationOptions
): Promise<FeaturedItemConfig[]> {
  const db = await getDb();
  const list = await listFeaturedItemsAdmin();
  const filtered = list.filter((entry) => entry.slug !== slug);
  if (filtered.length === list.length) {
    throw new CmsNotFoundError(`Featured item "${slug}" not found.`);
  }
  return persistFeaturedSnapshot(
    db,
    filtered,
    options ?? { changeNote: `Deleted featured item "${slug}"` }
  );
}

/* ─────────────────────────── Media Registry & Activation ─────────────────────────── */

export async function listMediaAssets(params?: {
  slot?: MediaSlot;
  entityKey?: string;
  folder?: string;
  limit?: number;
}): Promise<MediaAssetRecord[]> {
  if (!isMongoConfigured()) return [];
  const db = await getDb();
  const filter: Partial<Pick<MediaAssetDoc, "slot" | "entityKey" | "folder">> = {};
  if (params?.slot) filter.slot = params.slot;
  if (params?.entityKey) filter.entityKey = params.entityKey;
  if (params?.folder) filter.folder = params.folder;

  const limit = Math.min(Math.max(params?.limit ?? 50, 1), 200);
  const docs = await db
    .collection<MediaAssetDoc>(COLLECTIONS.mediaAssets)
    .find(filter)
    .sort({ version: -1, createdAt: -1 })
    .limit(limit)
    .toArray();

  return docs.map(serializeMediaAsset);
}

export async function registerMediaAsset(
  input: Omit<MediaAssetRecord, "id" | "version" | "createdAt">
): Promise<MediaAssetRecord> {
  const db = await getDb();
  const col = db.collection<MediaAssetDoc>(COLLECTIONS.mediaAssets);
  const entityKey = input.entityKey?.trim() || undefined;
  const versionFilter = entityKey
    ? { slot: input.slot, entityKey }
    : { slot: input.slot, entityKey: { $exists: false } };

  const latest = await col.find(versionFilter).sort({ version: -1 }).limit(1).next();

  const nextVersion = (latest?.version ?? 0) + 1;
  const doc: Omit<MediaAssetDoc, "_id"> = {
    slot: input.slot,
    ...(entityKey ? { entityKey } : {}),
    folder: input.folder,
    objectKey: input.objectKey,
    bucket: input.bucket,
    ...(input.etag ? { etag: input.etag } : {}),
    version: nextVersion,
    url: input.url,
    resourceType: input.resourceType,
    mimeType: input.mimeType,
    format: input.format,
    ...(input.width ? { width: input.width } : {}),
    ...(input.height ? { height: input.height } : {}),
    bytes: input.bytes,
    originalFilename: input.originalFilename,
    ...(input.label ? { label: input.label } : {}),
    createdAt: new Date(),
  };

  const result = await col.insertOne(doc as MediaAssetDoc);
  return serializeMediaAsset({ ...doc, _id: result.insertedId });
}

export async function activateMediaAsset(
  mediaId: string,
  options?: { entityKey?: string; changeNote?: string; skipRevalidate?: boolean }
): Promise<{ asset: MediaAssetRecord; updatedTarget: string }> {
  if (!ObjectId.isValid(mediaId)) {
    throw new CmsNotFoundError(`Invalid media asset id "${mediaId}".`);
  }

  const db = await getDb();
  const doc = await db
    .collection<MediaAssetDoc>(COLLECTIONS.mediaAssets)
    .findOne({ _id: new ObjectId(mediaId) });

  if (!doc) {
    throw new CmsNotFoundError(`Media asset "${mediaId}" not found.`);
  }

  const asset = serializeMediaAsset(doc);
  const targetKey = options?.entityKey?.trim() || asset.entityKey;

  switch (asset.slot) {
    case "avatar":
      await updateSiteSettingsAdmin(
        { media: { avatarAssetId: asset.id, avatarUrl: asset.url } },
        {
          changeNote: options?.changeNote ?? `Activated avatar media v${asset.version}`,
          skipRevalidate: options?.skipRevalidate,
        }
      );
      return { asset, updatedTarget: "site_settings.media.avatar" };

    case "favicon":
      await updateSiteSettingsAdmin(
        { media: { faviconAssetId: asset.id, faviconUrl: asset.url } },
        {
          changeNote: options?.changeNote ?? `Activated favicon media v${asset.version}`,
          skipRevalidate: options?.skipRevalidate,
        }
      );
      return { asset, updatedTarget: "site_settings.media.favicon" };

    case "banner":
      await updateSiteSettingsAdmin(
        { media: { bannerAssetId: asset.id, bannerUrl: asset.url } },
        {
          changeNote: options?.changeNote ?? `Activated banner media v${asset.version}`,
          skipRevalidate: options?.skipRevalidate,
        }
      );
      return { asset, updatedTarget: "site_settings.media.banner" };

    case "banner_static":
      await updateSiteSettingsAdmin(
        { media: { bannerStaticAssetId: asset.id, bannerStaticUrl: asset.url } },
        {
          changeNote: options?.changeNote ?? `Activated static banner media v${asset.version}`,
          skipRevalidate: options?.skipRevalidate,
        }
      );
      return { asset, updatedTarget: "site_settings.media.bannerStatic" };

    case "resume":
      await updateSiteSettingsAdmin(
        { media: { resumeAssetId: asset.id, resumeUrl: asset.url } },
        {
          changeNote: options?.changeNote ?? `Activated resume PDF v${asset.version}`,
          skipRevalidate: options?.skipRevalidate,
        }
      );
      return { asset, updatedTarget: "site_settings.media.resume" };

    case "project_icon":
    case "project_thumbnail": {
      if (!targetKey) {
        throw new CmsConflictError(
          `entityKey (project slug) is required for slot "${asset.slot}".`
        );
      }
      const existingProject = await getProjectAdmin(targetKey);
      if (!existingProject) {
        throw new CmsNotFoundError(`Project "${targetKey}" not found.`);
      }
      const nextProject: Project =
        asset.slot === "project_icon"
          ? { ...existingProject, icon: asset.url, iconAssetId: asset.id }
          : { ...existingProject, thumbnail: asset.url, thumbnailAssetId: asset.id };

      await upsertProjectAdmin(nextProject, {
        changeNote:
          options?.changeNote ?? `Activated ${asset.slot} v${asset.version} for "${targetKey}"`,
        skipRevalidate: options?.skipRevalidate,
        syncFeatured: false,
      });
      return { asset, updatedTarget: `projects.${targetKey}.${asset.slot}` };
    }

    case "featured_media": {
      if (!targetKey) {
        throw new CmsConflictError(`entityKey (featured slug) is required for "featured_media".`);
      }
      const list = await listFeaturedItemsAdmin();
      const target = list.find((item) => item.slug === targetKey);
      if (!target) {
        throw new CmsNotFoundError(`Featured item "${targetKey}" not found.`);
      }
      await upsertFeaturedItemAdmin(
        {
          ...target,
          thumbnail: asset.url,
          thumbnailAssetId: asset.id,
        },
        {
          changeNote:
            options?.changeNote ??
            `Activated featured thumbnail v${asset.version} for "${targetKey}"`,
          skipRevalidate: options?.skipRevalidate,
        }
      );
      return { asset, updatedTarget: `featured_items.${targetKey}.thumbnail` };
    }
  }
}

/* ─────────────────────────── Rollback & Full-Site Snapshots ─────────────────────────── */

export async function restoreRevisionById(revisionId: string) {
  const revision = await getRevisionById(revisionId);
  if (!revision) {
    throw new CmsNotFoundError(`Revision "${revisionId}" not found.`);
  }

  const db = await getDb();
  const note = `Restored from v${revision.version} (${revision.scope}:${revision.entityKey})`;

  switch (revision.scope) {
    case "site_settings": {
      const snap = revision.snapshot as SiteSettingsData;
      const restored = await updateSiteSettingsAdmin(
        {
          identity: snap.identity,
          about: snap.about,
          media: snap.media,
          contact: snap.contact,
          appearance: snap.appearance,
          slot: snap.slot,
        },
        { changeNote: note }
      );
      return { revision, restored };
    }

    case "socials": {
      const snap = revision.snapshot as SocialLink[];
      const restored = await persistSocialsSnapshot(db, snap, { changeNote: note });
      return { revision, restored };
    }

    case "skills": {
      const snap = revision.snapshot as StackCategory[];
      const restored = await persistStackSnapshot(db, snap, { changeNote: note });
      return { revision, restored };
    }

    case "project": {
      const snap = revision.snapshot as Project | { deleted: true; slug: string };
      if ("deleted" in snap && snap.deleted) {
        const col = db.collection<ProjectDoc>(COLLECTIONS.projects);
        await col.deleteOne({ slug: snap.slug });
        const recorded = await recordRevision(db, {
          scope: "project",
          entityKey: snap.slug,
          snapshot: snap,
          changeNote: note,
        });
        revalidatePortfolioCache([PORTFOLIO_CACHE_TAGS.projects, PORTFOLIO_CACHE_TAGS.featured]);
        return { revision, restored: recorded.snapshot };
      }
      const restored = await upsertProjectAdmin(snap as Project, { changeNote: note });
      return { revision, restored };
    }

    case "experience": {
      const snap = revision.snapshot as Experience[];
      const restored = await persistExperiencesSnapshot(db, snap, { changeNote: note });
      return { revision, restored };
    }

    case "achievement": {
      const snap = revision.snapshot as Achievement[];
      const restored = await persistAchievementsSnapshot(db, snap, { changeNote: note });
      return { revision, restored };
    }

    case "featured": {
      const snap = revision.snapshot as FeaturedItemConfig[];
      const restored = await persistFeaturedSnapshot(db, snap, { changeNote: note });
      return { revision, restored };
    }
  }
}

export async function createSiteSnapshot(
  label: string,
  note?: string
): Promise<SiteSnapshotRecord> {
  const db = await getDb();
  const [siteSettings, socials, stack, projects, experiences, achievements, featuredItems] =
    await Promise.all([
      getSiteSettingsAdmin(),
      listSocialsAdmin(),
      listSkillsAdmin(),
      listProjectsAdmin(),
      listExperiencesAdmin(),
      listAchievementsAdmin(),
      listFeaturedItemsAdmin(),
    ]);

  return insertSiteSnapshotDoc(db, {
    label,
    note,
    bundle: {
      siteSettings,
      socials,
      stack,
      projects,
      experiences,
      achievements,
      featuredItems,
    },
  });
}

export async function restoreSiteSnapshotById(snapshotId: string): Promise<SiteSnapshotRecord> {
  const snapshot = await getSiteSnapshotById(snapshotId);
  if (!snapshot) {
    throw new CmsNotFoundError(`Site snapshot "${snapshotId}" not found.`);
  }

  const db = await getDb();
  const changeNote = `Restored site snapshot "${snapshot.label}"`;
  const { bundle } = snapshot;

  await updateSiteSettingsAdmin(
    {
      identity: bundle.siteSettings.identity,
      about: bundle.siteSettings.about,
      media: bundle.siteSettings.media,
      contact: bundle.siteSettings.contact,
      appearance: bundle.siteSettings.appearance,
      integrations: bundle.siteSettings.integrations,
      slot: bundle.siteSettings.slot,
    },
    { changeNote, skipRevalidate: true }
  );

  await persistSocialsSnapshot(db, bundle.socials, { changeNote, skipRevalidate: true });
  await persistStackSnapshot(db, bundle.stack, { changeNote, skipRevalidate: true });

  // Restore projects collection cleanly
  const projectCol = db.collection<ProjectDoc>(COLLECTIONS.projects);
  const existingProjects = await projectCol.find({}).toArray();
  const prevVersions = new Map(existingProjects.map((p) => [p.slug, p.version ?? 0]));
  await projectCol.deleteMany({});

  if (bundle.projects.length > 0) {
    const now = new Date();
    await projectCol.insertMany(
      bundle.projects.map((p) => ({
        ...p,
        visible: isRecordVisible(p),
        version: (prevVersions.get(p.slug) ?? 0) + 1,
        updatedAt: now,
      }))
    );
  }
  for (const project of bundle.projects) {
    await recordRevision(db, {
      scope: "project",
      entityKey: project.slug,
      snapshot: project,
      changeNote,
    });
  }

  await persistExperiencesSnapshot(db, bundle.experiences, { changeNote, skipRevalidate: true });
  await persistAchievementsSnapshot(db, bundle.achievements, { changeNote, skipRevalidate: true });
  await persistFeaturedSnapshot(db, bundle.featuredItems, { changeNote, skipRevalidate: true });

  revalidatePortfolioCache([
    PORTFOLIO_CACHE_TAGS.all,
    PORTFOLIO_CACHE_TAGS.site,
    PORTFOLIO_CACHE_TAGS.socials,
    PORTFOLIO_CACHE_TAGS.skills,
    PORTFOLIO_CACHE_TAGS.projects,
    PORTFOLIO_CACHE_TAGS.experience,
    PORTFOLIO_CACHE_TAGS.achievements,
    PORTFOLIO_CACHE_TAGS.featured,
  ]);

  return snapshot;
}

export async function getAdminBootstrapData(): Promise<AdminBootstrapData> {
  const mongoConfigured = isMongoConfigured();
  const r2 = getR2Status();

  if (!mongoConfigured) {
    const projects = loadLocalProjectsRaw();
    return {
      status: {
        mongoConfigured: false,
        mongoSeeded: false,
        r2Configured: r2.configured,
        r2Bucket: r2.bucket,
        r2PublicUrl: r2.publicUrl,
      },
      siteSettings: buildDefaultSiteSettingsFromLocal(),
      socials: loadLocalSocialsRaw(),
      stack: loadLocalStackRaw(),
      projects,
      experiences: loadLocalExperienceRaw(),
      achievements: loadLocalAchievementsRaw(),
      featuredItems: projects
        .filter((p) => p.featured)
        .map((p, idx) => ({
          slug: `project-${p.slug}`,
          kind: "project" as const,
          refSlug: p.slug,
          order: idx + 1,
          visible: isRecordVisible(p),
        })),
      mediaAssets: [],
      revisions: [],
      snapshots: [],
    };
  }

  try {
    const db = await getDb();
    const mongoSeeded = await isFullySeeded(db);
    const [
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
      getSiteSettingsAdmin(),
      listSocialsAdmin(),
      listSkillsAdmin(),
      listProjectsAdmin(),
      listExperiencesAdmin(),
      listAchievementsAdmin(),
      listFeaturedItemsAdmin(),
      listMediaAssets({ limit: 120 }),
      listRevisions({ limit: 80 }),
      listSiteSnapshots(30),
    ]);

    return {
      status: {
        mongoConfigured: true,
        mongoSeeded,
        r2Configured: r2.configured,
        r2Bucket: r2.bucket,
        r2PublicUrl: r2.publicUrl,
      },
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
    };
  } catch (error) {
    const projects = loadLocalProjectsRaw();
    const mongoError = error instanceof Error ? error.message : String(error);
    return {
      status: {
        mongoConfigured: true,
        mongoSeeded: false,
        mongoError,
        r2Configured: r2.configured,
        r2Bucket: r2.bucket,
        r2PublicUrl: r2.publicUrl,
      },
      siteSettings: buildDefaultSiteSettingsFromLocal(),
      socials: loadLocalSocialsRaw(),
      stack: loadLocalStackRaw(),
      projects,
      experiences: loadLocalExperienceRaw(),
      achievements: loadLocalAchievementsRaw(),
      featuredItems: projects
        .filter((p) => p.featured)
        .map((p, idx) => ({
          slug: `project-${p.slug}`,
          kind: "project" as const,
          refSlug: p.slug,
          order: idx + 1,
          visible: isRecordVisible(p),
        })),
      mediaAssets: [],
      revisions: [],
      snapshots: [],
    };
  }
}

export async function getMongoFullySeededStatus(): Promise<boolean> {
  if (!isMongoConfigured()) return false;
  const db = await getDb();
  return isFullySeeded(db);
}

export async function bootstrapLocalContentIntoMongo(): Promise<{ seededScopes: string[] }> {
  const db = await getDb();
  const seededScopes: string[] = [];

  const siteExists = await db
    .collection<SiteSettingsDoc>(COLLECTIONS.siteSettings)
    .findOne({ _id: "default" }, { projection: { _id: 1 } });

  if (!siteExists) {
    const base = buildDefaultSiteSettingsFromLocal();
    await updateSiteSettingsAdmin(
      {
        identity: base.identity,
        about: base.about,
        media: base.media,
        contact: base.contact,
        appearance: base.appearance,
        slot: base.slot,
      },
      { changeNote: "Imported baseline site settings", skipRevalidate: true }
    );
    seededScopes.push("site_settings");
  }

  if (
    (await db.collection(COLLECTIONS.socials).countDocuments()) === 0 &&
    !(await hasScopeRevision(db, "socials"))
  ) {
    await replaceSocialsAdmin(loadLocalSocialsRaw(), {
      changeNote: "Imported content/socials.json",
      skipRevalidate: true,
    });
    seededScopes.push("socials");
  }

  if (
    (await db.collection(COLLECTIONS.skillCategories).countDocuments()) === 0 &&
    (await db.collection(COLLECTIONS.skills).countDocuments()) === 0 &&
    !(await hasScopeRevision(db, "skills"))
  ) {
    await replaceStackAdmin(loadLocalStackRaw(), {
      changeNote: "Imported content/stack.json",
      skipRevalidate: true,
    });
    seededScopes.push("skills");
  }

  const localProjects = loadLocalProjectsRaw();
  if (
    (await db.collection(COLLECTIONS.projects).countDocuments()) === 0 &&
    !(await hasScopeRevision(db, "project"))
  ) {
    for (const project of localProjects) {
      await upsertProjectAdmin(project, {
        changeNote: `Imported content/projects/${project.slug}.json`,
        skipRevalidate: true,
        syncFeatured: false,
        skipBaselineSeed: true,
      });
    }
    seededScopes.push("projects");
  }

  if (
    (await db.collection(COLLECTIONS.experiences).countDocuments()) === 0 &&
    !(await hasScopeRevision(db, "experience"))
  ) {
    await replaceExperiencesAdmin(loadLocalExperienceRaw(), {
      changeNote: "Imported content/experience.json",
      skipRevalidate: true,
    });
    seededScopes.push("experiences");
  }

  if (
    (await db.collection(COLLECTIONS.achievements).countDocuments()) === 0 &&
    !(await hasScopeRevision(db, "achievement"))
  ) {
    await replaceAchievementsAdmin(loadLocalAchievementsRaw(), {
      changeNote: "Imported content/achievements.json",
      skipRevalidate: true,
    });
    seededScopes.push("achievements");
  }

  if (
    (await db.collection(COLLECTIONS.featuredItems).countDocuments()) === 0 &&
    !(await hasScopeRevision(db, "featured"))
  ) {
    const initialFeatured: FeaturedItemConfig[] = localProjects
      .filter((p) => p.featured)
      .map((p, idx) => ({
        slug: `project-${p.slug}`,
        kind: "project",
        refSlug: p.slug,
        order: idx + 1,
        visible: isRecordVisible(p),
      }));
    await replaceFeaturedItemsAdmin(initialFeatured, {
      changeNote: "Imported initial featured items",
      skipRevalidate: true,
    });
    seededScopes.push("featured");
  }

  revalidatePortfolioCache([
    PORTFOLIO_CACHE_TAGS.all,
    PORTFOLIO_CACHE_TAGS.site,
    PORTFOLIO_CACHE_TAGS.socials,
    PORTFOLIO_CACHE_TAGS.skills,
    PORTFOLIO_CACHE_TAGS.projects,
    PORTFOLIO_CACHE_TAGS.experience,
    PORTFOLIO_CACHE_TAGS.achievements,
    PORTFOLIO_CACHE_TAGS.featured,
  ]);

  return { seededScopes };
}
