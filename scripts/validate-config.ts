import fs from "node:fs";
import path from "node:path";
import * as nextEnv from "@next/env";
import { getLocalSiteConfig, getMailConfig } from "../src/lib/config";
import { loadLocalPortfolioContent } from "../src/lib/content";
import { isMongoConfigured } from "../src/lib/db/mongo";
import { getBrandIcon } from "../src/lib/icons";
import { isR2Configured } from "../src/lib/media/r2";

const loadEnvConfig =
  nextEnv.loadEnvConfig ??
  (nextEnv as unknown as { default?: { loadEnvConfig: typeof nextEnv.loadEnvConfig } }).default
    ?.loadEnvConfig;

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  return `${(bytes / 1024).toFixed(1)} KB`;
}

function main() {
  const rootDir = process.cwd();
  loadEnvConfig(rootDir, process.env.NODE_ENV !== "production");

  const site = getLocalSiteConfig(rootDir);
  const mail = getMailConfig(rootDir);
  const content = loadLocalPortfolioContent(rootDir);

  const missingEnv: string[] = [];
  const missingAssets: string[] = [];
  const missingMail: string[] = [];
  const missingContent: string[] = [];
  const budgetWarnings: string[] = [];

  for (const link of site.socialLinks) {
    if (!link.url) {
      missingContent.push(
        `- [ ] \`content/socials.json\` (${link.key}) — ${link.label} URL is empty (renders inert until set)`
      );
    }
    if (!getBrandIcon(link.icon)) {
      missingContent.push(
        `- [ ] \`content/socials.json\` (${link.key}) — Unknown icon \`${link.icon}\` (renders globe fallback)`
      );
    }
  }

  if (!site.contact.email) {
    missingEnv.push("- [ ] `PORTFOLIO_CONTACT_EMAIL` — Contact email is empty");
  }

  if (site.slot.type === "none") {
    missingEnv.push(
      "- [ ] `PORTFOLIO_SLOT_TYPE` / `PORTFOLIO_SLOT_SRC` — Bottom-left media slot is reserved (`none`)"
    );
  } else if (!site.slot.src) {
    missingEnv.push(
      `- [ ] \`PORTFOLIO_SLOT_SRC\` — Slot type is \`${site.slot.type}\` but source URL/path is empty`
    );
  }

  if (site.assets.avatar.isPlaceholder) {
    missingAssets.push(
      "- [ ] `public/images/avatar.*` — Using generated pixel-art placeholder (`avatar.placeholder.png`); drop owner original as `public/images/avatar.png` (<= 20 KB)"
    );
  }
  if (site.assets.banner.isPlaceholder) {
    missingAssets.push(
      "- [ ] `public/images/banner.*` — Using generated pixel-art placeholder (`banner.placeholder.png`); drop owner original as `public/images/banner.png` (<= 150 KB)"
    );
  }
  if (!site.contact.resumeExists) {
    missingAssets.push(
      `- [ ] \`public${site.contact.resumePath || "/resume.pdf"}\` — Resume PDF not found on disk (Resume link renders inert until added)`
    );
  }

  // Check asset budgets
  if (site.assets.avatar.src) {
    const avatarFile = path.join(rootDir, "public", site.assets.avatar.src.replace(/^\/+/, ""));
    if (fs.existsSync(avatarFile)) {
      const size = fs.statSync(avatarFile).size;
      if (size > 20 * 1024) {
        budgetWarnings.push(
          `- [ ] \`${site.assets.avatar.src}\` is ${formatBytes(size)} (budget <= 20 KB). Run \`pnpm optimize:images\`.`
        );
      }
    }
  }
  if (site.assets.banner.src) {
    const bannerFile = path.join(rootDir, "public", site.assets.banner.src.replace(/^\/+/, ""));
    if (fs.existsSync(bannerFile)) {
      const size = fs.statSync(bannerFile).size;
      if (size > 150 * 1024) {
        budgetWarnings.push(
          `- [ ] \`${site.assets.banner.src}\` is ${formatBytes(size)} (budget <= 150 KB). Run \`pnpm optimize:images\`.`
        );
      }
    }
    if (site.assets.banner.staticSrc) {
      const staticFile = path.join(
        rootDir,
        "public",
        site.assets.banner.staticSrc.replace(/^\/+/, "")
      );
      if (fs.existsSync(staticFile)) {
        const staticSize = fs.statSync(staticFile).size;
        if (staticSize > 150 * 1024) {
          budgetWarnings.push(
            `- [ ] \`${site.assets.banner.staticSrc}\` is ${formatBytes(staticSize)} (static fallback budget <= 150 KB).`
          );
        }
      }
    }
  }

  if (!mail.apiKey) {
    missingMail.push(
      "- [ ] `MAIL_API_KEY` — Empty; contact form POST `/api/contact` returns graceful error and points visitors to `mailto:` fallback until configured"
    );
  }
  if (!mail.from) {
    missingMail.push(
      "- [ ] `MAIL_FROM` — Empty; set a verified sender address (e.g. `Portfolio <noreply@rohantewari.dev>`) for Resend"
    );
  }
  if (!mail.to) {
    missingMail.push("- [ ] `MAIL_TO` — Recipient email is empty");
  }
  if (!site.turnstileSiteKey || !mail.turnstileSecret) {
    missingMail.push(
      "- [ ] `TURNSTILE_SITE_KEY` / `TURNSTILE_SECRET` — Optional Cloudflare Turnstile spam check is currently off"
    );
  }
  if (!isMongoConfigured()) {
    missingEnv.push(
      "- [ ] `MONGODB_URI` — Not set yet; portfolio serves local `/content/*.json` fallback until configured"
    );
  }
  if (!isR2Configured()) {
    missingEnv.push(
      "- [ ] `R2_ACCOUNT_ID` / `R2_ACCESS_KEY_ID` / `R2_SECRET_ACCESS_KEY` / `R2_BUCKET_NAME` / `R2_PUBLIC_URL` — Not set yet; media uploads require Cloudflare R2 credentials"
    );
  }
  if (!process.env.ADMIN_API_SECRET?.trim()) {
    missingEnv.push(
      "- [ ] `ADMIN_API_SECRET` — Not set yet; `/api/admin/*` endpoints remain locked until configured"
    );
  }

  for (const project of content.allProjects) {
    const fileLabel = `content/projects/${project.slug}.json`;
    if (!project.summary) {
      missingContent.push(
        `- [ ] \`${fileLabel}\` — \`summary\` is empty (add project description from brief)`
      );
    }
    if (project.tech.length === 0) {
      missingContent.push(
        `- [ ] \`${fileLabel}\` — \`tech\` array is empty (add tech tags from brief)`
      );
    }
    if (!project.links?.live && !project.links?.github) {
      missingContent.push(
        `- [ ] \`${fileLabel}\` — \`links.live\` and \`links.github\` are both empty (render inert until configured)`
      );
    }
    if (!project.icon) {
      missingContent.push(`- [ ] \`${fileLabel}\` — Optional project \`icon\` path not set`);
    }
    if (project.thumbnail) {
      const thumbPath = path.join(rootDir, "public", project.thumbnail.replace(/^\/+/, ""));
      if (!fs.existsSync(thumbPath)) {
        missingAssets.push(
          `- [ ] \`public${project.thumbnail}\` — Referenced by \`${fileLabel}\` but missing on disk`
        );
      } else {
        const size = fs.statSync(thumbPath).size;
        if (size > 30 * 1024) {
          budgetWarnings.push(
            `- [ ] \`${project.thumbnail}\` is ${formatBytes(size)} (budget <= 30 KB). Run \`pnpm optimize:images\`.`
          );
        }
      }
    }
  }

  for (const exp of content.experience) {
    if (!exp.link) {
      missingContent.push(
        `- [ ] \`content/experience.json\` (${exp.org}) — Optional \`link\` is empty`
      );
    }
  }

  let stackItemCount = 0;
  for (const category of content.stack) {
    for (const skill of category.items) {
      stackItemCount += 1;
      if (skill.icon && !getBrandIcon(skill.icon)) {
        missingContent.push(
          `- [ ] \`content/stack.json\` (${category.key}/${skill.key}) — Unknown icon \`${skill.icon}\` (renders text-only chip)`
        );
      }
    }
  }

  const lines: string[] = [
    "# Portfolio Configuration & Asset TODO Report",
    "",
    "Generated by `pnpm validate` (`scripts/validate-config.ts`).",
    'All items below are tracked without blocking the build; unconfigured links and buttons render inert (`aria-disabled="true"`) unless `PORTFOLIO_HIDE_UNCONFIGURED=true`.',
    "",
    "## Environment & Slots (`.env.local` / hosting env)",
    ...(missingEnv.length > 0 ? missingEnv : ["- [x] All environment slots configured."]),
    "",
    "## Media & Static Assets (`/public`)",
    ...(missingAssets.length > 0 ? missingAssets : ["- [x] All media assets present."]),
    "",
    "## Contact & Spam Protection Secrets",
    ...(missingMail.length > 0 ? missingMail : ["- [x] Mail provider and Turnstile configured."]),
    "",
    "## Content Gaps (`/content`)",
    ...(missingContent.length > 0
      ? missingContent
      : ["- [x] All content entries have complete descriptions, tech lists, and links."]),
    "",
    "## Asset Budget Checks",
    ...(budgetWarnings.length > 0
      ? budgetWarnings
      : ["- [x] All present image assets are within Section 9 size budgets."]),
    "",
  ];

  fs.writeFileSync(path.join(rootDir, "TODO_REPORT.md"), lines.join("\n"), "utf8");

  console.log(
    `✓ Validated config & content (${site.socialLinks.length} socials, ${content.allProjects.length} projects, ${content.experience.length} experience, ${content.achievements.length} achievements, ${stackItemCount} stack items across ${content.stack.length} categories).`
  );
  console.log("✓ Wrote TODO_REPORT.md");
}

try {
  main();
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  process.exit(1);
}
