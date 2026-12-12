import fs from "node:fs";
import path from "node:path";
import { loadAbout, loadSocials } from "@/lib/content";
import { MailEnvSchema, SiteEnvSchema, formatZodError } from "@/lib/schema";
import type { MailConfig, MediaAsset, SiteConfig, SocialLink } from "@/lib/types";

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

function parseDotEnvString(raw: string): Record<string, string> {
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

const IMAGE_EXTENSIONS = ["webp", "png", "gif", "jpg", "jpeg", "avif", "svg"];

function findStaticFallback(publicDir: string, baseName: "avatar" | "banner"): string | undefined {
  for (const ext of ["webp", "png", "jpg", "jpeg"]) {
    const candidate = `${baseName}-static.${ext}`;
    if (fs.existsSync(path.join(publicDir, "images", candidate))) {
      return `/images/${candidate}`;
    }
  }
  return undefined;
}

function findImageAsset(publicDir: string, baseName: "avatar" | "banner"): MediaAsset {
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

function normalizeWebsiteUrl(website: string): string {
  const trimmed = website.trim();
  if (!trimmed) return "";
  if (trimmed.startsWith("https://") || trimmed.startsWith("http://")) {
    return trimmed;
  }
  return `https://${trimmed}`;
}

function resolveResumeAsset(
  publicDir: string,
  configuredPath: string
): { resumePath: string; resumeExists: boolean } {
  const cleanResumePath = configuredPath.startsWith("/")
    ? configuredPath
    : configuredPath
      ? `/${configuredPath}`
      : "";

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

export function getSiteConfig(rootDir: string = process.cwd()): SiteConfig {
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

  const socialLinks: SocialLink[] = loadSocials(rootDir);
  const about = loadAbout(rootDir);
  const aboutDescription = about.paragraphs.join(" ").replace(/\*\*/g, "");

  return {
    identity: {
      name: data.PORTFOLIO_NAME,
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
    slot: {
      type: data.PORTFOLIO_SLOT_TYPE,
      src: data.PORTFOLIO_SLOT_SRC,
      title: data.PORTFOLIO_SLOT_TITLE,
    },
    assets: {
      avatar: findImageAsset(publicDir, "avatar"),
      banner: findImageAsset(publicDir, "banner"),
    },
    turnstileSiteKey: data.TURNSTILE_SITE_KEY,
  };
}

/** Server-only mail configuration. Never pass this return object to Client Components. */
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
