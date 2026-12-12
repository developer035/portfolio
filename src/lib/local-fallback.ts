import fs from "node:fs";
import path from "node:path";
import type { z } from "zod";
import {
  AboutSchema,
  AchievementListSchema,
  ExperienceListSchema,
  MailEnvSchema,
  ProjectSchema,
  SiteEnvSchema,
  SocialListSchema,
  StackListSchema,
  formatZodError,
} from "@/lib/schema";
import type {
  Achievement,
  Experience,
  FeaturedFeedEntry,
  MailConfig,
  MediaAsset,
  PortfolioContent,
  Project,
  SiteConfig,
  SocialLink,
  StackCategory,
  StackSkill,
} from "@/lib/types";

const DEFAULT_PUBLIC_ENV: Record<string, string> = {
  PORTFOLIO_NAME: "Rohan Tewari",
  PORTFOLIO_HANDLE: "@rohantewari.dev",
  PORTFOLIO_DESIGNATION: "Full-Stack & Android Developer",
  PORTFOLIO_HEADLINE: "",
  PORTFOLIO_DESCRIPTION:
    "I build end-to-end products — from Android apps to scalable web platforms and cloud infrastructure.",
  PORTFOLIO_EDUCATION: "IIIT Sonepat · B.Tech IT (2024–2028)",
  PORTFOLIO_WEBSITE: "rohantewari.dev",
  PORTFOLIO_AVAILABILITY_TEXT: "Open to Internships & Full-time Roles",
  PORTFOLIO_AVAILABILITY_SHOW: "false",

  PORTFOLIO_CONTACT_EMAIL: "contact@rohantewari.dev",
  PORTFOLIO_RESUME_PATH: "/Rohan_Tewari Resume.pdf",

  PORTFOLIO_DEFAULT_THEME: "dark",
  PORTFOLIO_HIDE_UNCONFIGURED: "false",

  PORTFOLIO_SLOT_TYPE: "none",
  PORTFOLIO_SLOT_SRC: "",
  PORTFOLIO_SLOT_TITLE: "",

  TURNSTILE_SITE_KEY: "",
};

const DEFAULT_MAIL_ENV: Record<string, string> = {
  MAIL_PROVIDER: "resend",
  MAIL_API_KEY: "",
  MAIL_FROM: "",
  MAIL_TO: "contact@rohantewari.dev",
  TURNSTILE_SECRET: "",
};

const IMAGE_EXTENSIONS = ["webp", "png", "gif", "jpg", "jpeg", "avif", "svg"];
const THUMBNAIL_EXTENSIONS = ["webp", "png", "jpg", "jpeg", "avif", "gif"];

export function stripFormattedText(text: string): string {
  return text
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, "$1")
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/\*([^*]+)\*/g, "$1")
    .replace(/`([^`]+)`/g, "$1");
}

export function slugifyKey(input: string): string {
  return (
    input
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || "item"
  );
}

export function isRecordVisible(item: { visible?: boolean; hidden?: boolean }): boolean {
  return item.visible !== undefined ? item.visible : !item.hidden;
}

export function normalizeWebsiteUrl(website: string): string {
  const trimmed = website.trim();
  if (!trimmed) return "";
  if (trimmed.startsWith("https://") || trimmed.startsWith("http://")) {
    return trimmed;
  }
  return `https://${trimmed}`;
}

export function parseDotEnvString(raw: string): Record<string, string> {
  const result: Record<string, string> = {};
  const lines = raw.replace(/\r\n?/g, "\n").split("\n");
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eqIndex = trimmed.indexOf("=");
    if (eqIndex <= 0) continue;
    const key = trimmed.slice(0, eqIndex).trim();
    let value = trimmed.slice(eqIndex + 1).trim();

    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    } else {
      const commentIdx = value.indexOf("#");
      if (commentIdx !== -1) {
        value = value.slice(0, commentIdx).trim();
      }
    }
    result[key] = value;
  }
  return result;
}

function readPortfolioEnvFallback(rootDir: string): Record<string, string> {
  const candidate = path.join(rootDir, ".env.portfolio");
  if (!fs.existsSync(candidate)) {
    return {};
  }
  return parseDotEnvString(fs.readFileSync(candidate, "utf8"));
}

function resolveEnvMap(
  defaults: Record<string, string>,
  portfolioFileEnv: Record<string, string>
): Record<string, string> {
  const merged: Record<string, string> = {};
  for (const key of Object.keys(defaults)) {
    if (process.env[key] !== undefined) {
      merged[key] = process.env[key] ?? "";
    } else if (portfolioFileEnv[key] !== undefined) {
      merged[key] = portfolioFileEnv[key];
    } else {
      merged[key] = defaults[key];
    }
  }
  return merged;
}

function findStaticFallback(publicDir: string, baseName: "avatar" | "banner"): string | undefined {
  for (const ext of ["webp", "png", "jpg", "jpeg"]) {
    const candidate = `${baseName}-static.${ext}`;
    if (fs.existsSync(path.join(publicDir, "images", candidate))) {
      return `/images/${candidate}`;
    }
  }
  return undefined;
}

export function findLocalImageAsset(publicDir: string, baseName: "avatar" | "banner"): MediaAsset {
  const staticSrc = baseName === "banner" ? findStaticFallback(publicDir, baseName) : undefined;

  for (const ext of IMAGE_EXTENSIONS) {
    const candidate = `${baseName}.${ext}`;
    if (fs.existsSync(path.join(publicDir, "images", candidate))) {
      return { src: `/images/${candidate}`, staticSrc, isPlaceholder: false };
    }
  }

  for (const ext of IMAGE_EXTENSIONS) {
    const candidate = `${baseName}.placeholder.${ext}`;
    if (fs.existsSync(path.join(publicDir, "images", candidate))) {
      return { src: `/images/${candidate}`, isPlaceholder: true };
    }
  }

  return { src: "", isPlaceholder: true };
}

export function resolveResumeAsset(
  publicDir: string,
  configuredPath: string
): { resumePath: string; resumeExists: boolean } {
  const trimmed = configuredPath.trim();
  if (trimmed.startsWith("https://") || trimmed.startsWith("http://")) {
    return { resumePath: trimmed, resumeExists: true };
  }

  const cleanResumePath = trimmed.startsWith("/") ? trimmed : trimmed ? `/${trimmed}` : "";

  if (
    cleanResumePath.length > 0 &&
    fs.existsSync(path.join(publicDir, cleanResumePath.replace(/^\/+/, "")))
  ) {
    return { resumePath: cleanResumePath, resumeExists: true };
  }

  if (fs.existsSync(publicDir)) {
    const pdfs = fs
      .readdirSync(publicDir, { withFileTypes: true })
      .filter((entry) => entry.isFile() && entry.name.toLowerCase().endsWith(".pdf"))
      .map((entry) => entry.name)
      .sort((a, b) => a.localeCompare(b));

    if (pdfs.length > 0) {
      return { resumePath: `/${pdfs[0]}`, resumeExists: true };
    }
  }

  return { resumePath: cleanResumePath, resumeExists: false };
}

function readAndValidateJson<T>(filePath: string, label: string, schema: z.ZodType<T>): T {
  let rawText: string;
  try {
    rawText = fs.readFileSync(filePath, "utf8");
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    throw new Error(`Unable to read ${label}: ${message}`);
  }

  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(rawText);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    throw new Error(`Invalid JSON syntax in ${label}: ${message}`);
  }

  const result = schema.safeParse(parsedJson);
  if (!result.success) {
    throw new Error(formatZodError(result.error, label));
  }
  return result.data;
}

function resolveProjectThumbnail(
  rootDir: string,
  slug: string,
  configuredThumbnail?: string
): string | undefined {
  const clean = configuredThumbnail?.trim();
  if (clean) return clean;

  const projectAssetsDir = path.join(rootDir, "public", "projects", slug);
  for (const ext of THUMBNAIL_EXTENSIONS) {
    const candidate = `thumbnail.${ext}`;
    if (fs.existsSync(path.join(projectAssetsDir, candidate))) {
      return `/projects/${slug}/${candidate}`;
    }
  }
  return undefined;
}

export function loadLocalProjectsRaw(rootDir: string = process.cwd()): Project[] {
  const projectsDir = path.join(rootDir, "content", "projects");
  if (!fs.existsSync(projectsDir)) {
    throw new Error(`Missing directory: content/projects (${projectsDir})`);
  }

  const entries = fs
    .readdirSync(projectsDir, { withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name.endsWith(".json"))
    .sort((a, b) => a.name.localeCompare(b.name));

  const seenSlugs = new Set<string>();
  const projects: Project[] = [];

  for (const entry of entries) {
    const relativePath = `content/projects/${entry.name}`;
    const fullPath = path.join(projectsDir, entry.name);
    const project = readAndValidateJson(fullPath, relativePath, ProjectSchema);

    const expectedSlug = entry.name.replace(/\.json$/, "");
    if (project.slug !== expectedSlug) {
      throw new Error(
        `Validation failed for ${relativePath}:\n  - slug: Expected "${expectedSlug}" to match filename, got "${project.slug}"`
      );
    }

    if (seenSlugs.has(project.slug)) {
      throw new Error(
        `Validation failed for ${relativePath}:\n  - slug: Duplicate slug "${project.slug}"`
      );
    }
    seenSlugs.add(project.slug);

    projects.push({
      ...project,
      visible: isRecordVisible(project),
      thumbnail: resolveProjectThumbnail(rootDir, project.slug, project.thumbnail),
    });
  }

  return projects.sort((a, b) => a.order - b.order || a.name.localeCompare(b.name));
}

export function loadLocalProjects(rootDir: string = process.cwd()): Project[] {
  return loadLocalProjectsRaw(rootDir).filter((project) => isRecordVisible(project));
}

export function loadLocalExperienceRaw(rootDir: string = process.cwd()): Experience[] {
  const raw = readAndValidateJson(
    path.join(rootDir, "content", "experience.json"),
    "content/experience.json",
    ExperienceListSchema
  );

  return raw.map((item, idx) => ({
    ...item,
    slug: item.slug ?? slugifyKey(`${item.org}-${item.start}-${idx}`),
    order: item.order ?? idx + 1,
    visible: isRecordVisible(item),
  }));
}

export function loadLocalExperience(rootDir: string = process.cwd()): Experience[] {
  return loadLocalExperienceRaw(rootDir).filter((item) => isRecordVisible(item));
}

export function loadLocalAchievementsRaw(rootDir: string = process.cwd()): Achievement[] {
  const raw = readAndValidateJson(
    path.join(rootDir, "content", "achievements.json"),
    "content/achievements.json",
    AchievementListSchema
  );

  return raw.map((item, idx) => ({
    ...item,
    slug: item.slug ?? slugifyKey(`${item.title}-${item.year ?? idx}`),
    order: item.order ?? idx + 1,
    visible: isRecordVisible(item),
  }));
}

export function loadLocalAchievements(rootDir: string = process.cwd()): Achievement[] {
  return loadLocalAchievementsRaw(rootDir).filter((item) => isRecordVisible(item));
}

export function loadLocalStackRaw(rootDir: string = process.cwd()): StackCategory[] {
  const raw = readAndValidateJson(
    path.join(rootDir, "content", "stack.json"),
    "content/stack.json",
    StackListSchema
  );

  const seenCategoryKeys = new Set<string>();
  const seenSkillKeys = new Set<string>();
  const categories: StackCategory[] = [];

  for (const [catIdx, category] of raw.entries()) {
    if (seenCategoryKeys.has(category.key)) {
      throw new Error(
        `Validation failed for content/stack.json:\n  - key: Duplicate category key "${category.key}"`
      );
    }
    seenCategoryKeys.add(category.key);

    const items: StackSkill[] = [];
    for (const [skillIdx, item] of category.items.entries()) {
      if (seenSkillKeys.has(item.key)) {
        throw new Error(
          `Validation failed for content/stack.json:\n  - key: Duplicate skill key "${item.key}"`
        );
      }
      seenSkillKeys.add(item.key);

      items.push({
        key: item.key,
        label: item.label,
        icon: item.icon,
        order: item.order ?? skillIdx + 1,
        visible: isRecordVisible(item),
        hidden: item.hidden,
      });
    }

    categories.push({
      key: category.key,
      label: category.label,
      order: category.order ?? catIdx + 1,
      visible: isRecordVisible(category),
      hidden: category.hidden,
      items,
    });
  }

  return categories;
}

export function loadLocalStack(rootDir: string = process.cwd()): StackCategory[] {
  return loadLocalStackRaw(rootDir)
    .filter((category) => isRecordVisible(category))
    .map((category) => ({
      ...category,
      items: category.items.filter((item) => isRecordVisible(item)),
    }))
    .filter((category) => category.items.length > 0);
}

export function loadLocalSocialsRaw(rootDir: string = process.cwd()): SocialLink[] {
  const raw = readAndValidateJson(
    path.join(rootDir, "content", "socials.json"),
    "content/socials.json",
    SocialListSchema
  );

  const seenKeys = new Set<string>();
  const socials: SocialLink[] = [];

  for (const [idx, item] of raw.entries()) {
    if (seenKeys.has(item.key)) {
      throw new Error(
        `Validation failed for content/socials.json:\n  - key: Duplicate key "${item.key}"`
      );
    }
    seenKeys.add(item.key);

    socials.push({
      key: item.key,
      label: item.label,
      url: item.url,
      icon: item.icon ?? item.key,
      order: item.order ?? idx + 1,
      visible: isRecordVisible(item),
      hidden: item.hidden,
    });
  }

  return socials;
}

export function loadLocalSocials(rootDir: string = process.cwd()): SocialLink[] {
  return loadLocalSocialsRaw(rootDir).filter((item) => isRecordVisible(item));
}

export function loadLocalAbout(rootDir: string = process.cwd()): { paragraphs: string[] } {
  return readAndValidateJson(
    path.join(rootDir, "content", "about.json"),
    "content/about.json",
    AboutSchema
  );
}

export function getLocalSiteConfig(rootDir: string = process.cwd()): SiteConfig {
  const portfolioFileEnv = readPortfolioEnvFallback(rootDir);
  const raw = resolveEnvMap(DEFAULT_PUBLIC_ENV, portfolioFileEnv);
  const parsed = SiteEnvSchema.safeParse(raw);

  if (!parsed.success) {
    throw new Error(formatZodError(parsed.error, ".env.local / .env.portfolio (site config)"));
  }

  const data = parsed.data;
  const publicDir = path.join(rootDir, "public");
  const { resumePath: cleanResumePath, resumeExists } = resolveResumeAsset(
    publicDir,
    data.PORTFOLIO_RESUME_PATH
  );

  const socialLinks = loadLocalSocials(rootDir);
  const about = loadLocalAbout(rootDir);
  const aboutDescription = stripFormattedText(about.paragraphs.join(" "));

  return {
    identity: {
      name: data.PORTFOLIO_NAME,
      browserTitle: data.PORTFOLIO_NAME,
      handle: data.PORTFOLIO_HANDLE,
      designation: data.PORTFOLIO_DESIGNATION,
      headline: data.PORTFOLIO_HEADLINE,
      description: aboutDescription,
      aboutParagraphs: about.paragraphs,
      education: data.PORTFOLIO_EDUCATION,
      website: data.PORTFOLIO_WEBSITE,
      websiteUrl: normalizeWebsiteUrl(data.PORTFOLIO_WEBSITE),
      availabilityText: data.PORTFOLIO_AVAILABILITY_TEXT,
      availabilityShow: data.PORTFOLIO_AVAILABILITY_SHOW,
    },
    socialLinks,
    contact: {
      email: data.PORTFOLIO_CONTACT_EMAIL,
      resumePath: cleanResumePath,
      resumeExists,
    },
    appearance: {
      defaultTheme: data.PORTFOLIO_DEFAULT_THEME,
      hideUnconfigured: data.PORTFOLIO_HIDE_UNCONFIGURED,
    },
    integrations: {
      githubUsername: "",
    },
    slot: {
      type: data.PORTFOLIO_SLOT_TYPE,
      src: data.PORTFOLIO_SLOT_SRC,
      title: data.PORTFOLIO_SLOT_TITLE,
    },
    assets: {
      avatar: findLocalImageAsset(publicDir, "avatar"),
      banner: findLocalImageAsset(publicDir, "banner"),
      favicon: {
        src: "/favicon.ico",
        isPlaceholder: false,
      },
    },
    turnstileSiteKey: data.TURNSTILE_SITE_KEY,
  };
}

export function loadLocalPortfolioContent(rootDir: string = process.cwd()): PortfolioContent {
  const allProjects = loadLocalProjects(rootDir);
  const featuredProjects = allProjects.filter((project) => project.featured);
  const featuredFeed: FeaturedFeedEntry[] = featuredProjects.map((project, idx) => ({
    slug: `project-${project.slug}`,
    kind: "project",
    order: idx + 1,
    project,
  }));
  const experience = loadLocalExperience(rootDir);
  const achievements = loadLocalAchievements(rootDir);
  const stack = loadLocalStack(rootDir);

  return {
    allProjects,
    featuredProjects,
    featuredFeed,
    experience,
    achievements,
    stack,
  };
}

export function getMailConfig(rootDir: string = process.cwd()): MailConfig {
  const portfolioFileEnv = readPortfolioEnvFallback(rootDir);
  const raw = resolveEnvMap(DEFAULT_MAIL_ENV, portfolioFileEnv);
  const parsed = MailEnvSchema.safeParse(raw);

  if (!parsed.success) {
    throw new Error(formatZodError(parsed.error, ".env.local / .env.portfolio (mail config)"));
  }

  return {
    provider: parsed.data.MAIL_PROVIDER,
    apiKey: parsed.data.MAIL_API_KEY,
    from: parsed.data.MAIL_FROM,
    to: parsed.data.MAIL_TO,
    turnstileSecret: parsed.data.TURNSTILE_SECRET,
  };
}
