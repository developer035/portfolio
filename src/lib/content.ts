import fs from "node:fs";
import path from "node:path";
import type { z } from "zod";
import {
  AboutSchema,
  AchievementListSchema,
  ExperienceListSchema,
  ProjectSchema,
  SocialListSchema,
  StackListSchema,
  formatZodError,
} from "@/lib/schema";
import type {
  Achievement,
  Experience,
  PortfolioContent,
  Project,
  SocialLink,
  StackCategory,
  StackSkill,
} from "@/lib/types";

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

const THUMBNAIL_EXTENSIONS = ["webp", "png", "jpg", "jpeg", "avif", "gif"];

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

export function loadProjects(rootDir: string = process.cwd()): Project[] {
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

    if (!project.hidden) {
      projects.push({
        ...project,
        thumbnail: resolveProjectThumbnail(rootDir, project.slug, project.thumbnail),
      });
    }
  }

  return projects.sort((a, b) => a.order - b.order || a.name.localeCompare(b.name));
}

export function loadExperience(rootDir: string = process.cwd()): Experience[] {
  return readAndValidateJson(
    path.join(rootDir, "content", "experience.json"),
    "content/experience.json",
    ExperienceListSchema
  );
}

export function loadAchievements(rootDir: string = process.cwd()): Achievement[] {
  return readAndValidateJson(
    path.join(rootDir, "content", "achievements.json"),
    "content/achievements.json",
    AchievementListSchema
  );
}

export function loadStack(rootDir: string = process.cwd()): StackCategory[] {
  const raw = readAndValidateJson(
    path.join(rootDir, "content", "stack.json"),
    "content/stack.json",
    StackListSchema
  );

  const seenCategoryKeys = new Set<string>();
  const seenSkillKeys = new Set<string>();
  const categories: StackCategory[] = [];

  for (const category of raw) {
    if (seenCategoryKeys.has(category.key)) {
      throw new Error(
        `Validation failed for content/stack.json:\n  - key: Duplicate category key "${category.key}"`
      );
    }
    seenCategoryKeys.add(category.key);

    const visibleItems: StackSkill[] = [];
    for (const item of category.items) {
      if (seenSkillKeys.has(item.key)) {
        throw new Error(
          `Validation failed for content/stack.json:\n  - key: Duplicate skill key "${item.key}"`
        );
      }
      seenSkillKeys.add(item.key);

      if (!item.hidden) {
        visibleItems.push({
          key: item.key,
          label: item.label,
          icon: item.icon,
        });
      }
    }

    if (!category.hidden && visibleItems.length > 0) {
      categories.push({
        key: category.key,
        label: category.label,
        items: visibleItems,
      });
    }
  }

  return categories;
}

export function loadSocials(rootDir: string = process.cwd()): SocialLink[] {
  const raw = readAndValidateJson(
    path.join(rootDir, "content", "socials.json"),
    "content/socials.json",
    SocialListSchema
  );

  const seenKeys = new Set<string>();
  const socials: SocialLink[] = [];

  for (const item of raw) {
    if (seenKeys.has(item.key)) {
      throw new Error(
        `Validation failed for content/socials.json:\n  - key: Duplicate key "${item.key}"`
      );
    }
    seenKeys.add(item.key);

    if (!item.hidden) {
      socials.push({
        key: item.key,
        label: item.label,
        url: item.url,
        icon: item.icon ?? item.key,
      });
    }
  }

  return socials;
}

export function loadAbout(rootDir: string = process.cwd()): { paragraphs: string[] } {
  return readAndValidateJson(
    path.join(rootDir, "content", "about.json"),
    "content/about.json",
    AboutSchema
  );
}

export function loadPortfolioContent(rootDir: string = process.cwd()): PortfolioContent {
  const allProjects = loadProjects(rootDir);
  const featuredProjects = allProjects.filter((project) => project.featured);
  const experience = loadExperience(rootDir);
  const achievements = loadAchievements(rootDir);
  const stack = loadStack(rootDir);

  return {
    allProjects,
    featuredProjects,
    experience,
    achievements,
    stack,
  };
}
