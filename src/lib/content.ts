import fs from "node:fs";
import path from "node:path";
import type { z } from "zod";
import {
  AchievementListSchema,
  ExperienceListSchema,
  ProjectSchema,
  StackListSchema,
  formatZodError,
} from "@/lib/schema";
import type { Achievement, Experience, PortfolioContent, Project, StackItem } from "@/lib/types";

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
      projects.push(project);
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

export function loadStack(rootDir: string = process.cwd()): StackItem[] {
  return readAndValidateJson(
    path.join(rootDir, "content", "stack.json"),
    "content/stack.json",
    StackListSchema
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
