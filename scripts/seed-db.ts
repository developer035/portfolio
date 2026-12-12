import fs from "node:fs";
import path from "node:path";
import * as nextEnv from "@next/env";
import {
  buildDefaultSiteSettingsFromLocal,
  createSiteSnapshot,
  listMediaAssets,
  registerMediaAsset,
  replaceAchievementsAdmin,
  replaceExperiencesAdmin,
  replaceFeaturedItemsAdmin,
  replaceSocialsAdmin,
  replaceStackAdmin,
  updateSiteSettingsAdmin,
  upsertProjectAdmin,
} from "../src/lib/cms/repository";
import { getMongoClient, isMongoConfigured } from "../src/lib/db/mongo";
import {
  getLocalSiteConfig,
  loadLocalAchievementsRaw,
  loadLocalExperienceRaw,
  loadLocalProjectsRaw,
  loadLocalSocialsRaw,
  loadLocalStackRaw,
} from "../src/lib/local-fallback";
import { isR2Configured, uploadToR2 } from "../src/lib/media/r2";
import type { FeaturedItemConfig, MediaAssetRecord, MediaSlot } from "../src/lib/types";

const loadEnvConfig =
  nextEnv.loadEnvConfig ??
  (nextEnv as unknown as { default?: { loadEnvConfig: typeof nextEnv.loadEnvConfig } }).default
    ?.loadEnvConfig;

function inferMimeType(filePath: string): string | undefined {
  const lower = filePath.toLowerCase();
  if (lower.endsWith(".pdf")) return "application/pdf";
  if (lower.endsWith(".png")) return "image/png";
  if (lower.endsWith(".webp")) return "image/webp";
  if (lower.endsWith(".gif")) return "image/gif";
  if (lower.endsWith(".jpg") || lower.endsWith(".jpeg")) return "image/jpeg";
  if (lower.endsWith(".svg")) return "image/svg+xml";
  return undefined;
}

async function uploadOrReuseLocalMedia(params: {
  rootDir: string;
  publicRelPath: string;
  slot: MediaSlot;
  entityKey?: string;
  label?: string;
  force: boolean;
}): Promise<MediaAssetRecord | null> {
  const cleanRel = params.publicRelPath.trim();
  if (!cleanRel || cleanRel.startsWith("http://") || cleanRel.startsWith("https://")) {
    return null;
  }

  const diskPath = path.join(params.rootDir, "public", cleanRel.replace(/^\/+/, ""));
  if (!fs.existsSync(diskPath)) {
    return null;
  }

  if (!params.force) {
    const existing = await listMediaAssets({
      slot: params.slot,
      entityKey: params.entityKey,
      limit: 1,
    });
    if (existing.length > 0 && existing[0]) {
      console.log(
        `  ↺ Reusing existing R2 asset for ${params.slot}${params.entityKey ? ` (${params.entityKey})` : ""}: ${existing[0].objectKey} (v${existing[0].version})`
      );
      return existing[0];
    }
  }

  const buffer = fs.readFileSync(diskPath);
  const filename = path.basename(diskPath);
  const uploaded = await uploadToR2({
    buffer,
    filename,
    slot: params.slot,
    entityKey: params.entityKey,
    mimeType: inferMimeType(diskPath),
  });

  const saved = await registerMediaAsset({
    slot: params.slot,
    entityKey: params.entityKey,
    folder: uploaded.folder,
    objectKey: uploaded.objectKey,
    bucket: uploaded.bucket,
    etag: uploaded.etag,
    url: uploaded.url,
    resourceType: uploaded.resourceType,
    mimeType: uploaded.mimeType,
    format: uploaded.format,
    width: uploaded.width,
    height: uploaded.height,
    bytes: uploaded.bytes,
    originalFilename: uploaded.originalFilename,
    label: params.label ?? `Initial seed (${filename})`,
  });

  console.log(
    `  ↑ Uploaded ${cleanRel} -> r2://${saved.bucket}/${saved.objectKey} (v${saved.version})`
  );
  return saved;
}

async function main() {
  const rootDir = process.cwd();
  loadEnvConfig(rootDir, process.env.NODE_ENV !== "production");

  if (!isMongoConfigured()) {
    console.error("✗ MONGODB_URI is not set. Add MONGODB_URI to your environment and retry.");
    process.exit(1);
  }

  const force = process.argv.includes("--force");
  const r2Ready = isR2Configured();

  if (!r2Ready) {
    console.log(
      "! Cloudflare R2 credentials are not set yet — seeding MongoDB using local /public paths. Re-run `pnpm seed:db` after setting R2_* variables to upload local media into R2 folders."
    );
  }

  const localSite = getLocalSiteConfig(rootDir);
  const baseSettings = buildDefaultSiteSettingsFromLocal(rootDir);

  if (r2Ready) {
    console.log("Uploading / verifying site media in Cloudflare R2 folders...");
    const avatarAsset = localSite.assets.avatar.src
      ? await uploadOrReuseLocalMedia({
          rootDir,
          publicRelPath: localSite.assets.avatar.src,
          slot: "avatar",
          force,
        })
      : null;

    const bannerAsset = localSite.assets.banner.src
      ? await uploadOrReuseLocalMedia({
          rootDir,
          publicRelPath: localSite.assets.banner.src,
          slot: "banner",
          force,
        })
      : null;

    const bannerStaticAsset = localSite.assets.banner.staticSrc
      ? await uploadOrReuseLocalMedia({
          rootDir,
          publicRelPath: localSite.assets.banner.staticSrc,
          slot: "banner_static",
          force,
        })
      : null;

    const resumeAsset =
      localSite.contact.resumeExists && localSite.contact.resumePath
        ? await uploadOrReuseLocalMedia({
            rootDir,
            publicRelPath: localSite.contact.resumePath,
            slot: "resume",
            force,
          })
        : null;

    if (avatarAsset) {
      baseSettings.media.avatarAssetId = avatarAsset.id;
      baseSettings.media.avatarUrl = avatarAsset.url;
    }
    if (bannerAsset) {
      baseSettings.media.bannerAssetId = bannerAsset.id;
      baseSettings.media.bannerUrl = bannerAsset.url;
    }
    if (bannerStaticAsset) {
      baseSettings.media.bannerStaticAssetId = bannerStaticAsset.id;
      baseSettings.media.bannerStaticUrl = bannerStaticAsset.url;
    }
    if (resumeAsset) {
      baseSettings.media.resumeAssetId = resumeAsset.id;
      baseSettings.media.resumeUrl = resumeAsset.url;
    }
  }

  console.log("Seeding MongoDB collections...");

  await updateSiteSettingsAdmin(
    {
      identity: baseSettings.identity,
      about: baseSettings.about,
      media: baseSettings.media,
      contact: baseSettings.contact,
      appearance: baseSettings.appearance,
      slot: baseSettings.slot,
    },
    { changeNote: "Initial seed from /content and env defaults", skipRevalidate: true }
  );

  const socials = loadLocalSocialsRaw(rootDir);
  await replaceSocialsAdmin(socials, {
    changeNote: "Initial seed from content/socials.json",
    skipRevalidate: true,
  });

  const stack = loadLocalStackRaw(rootDir);
  await replaceStackAdmin(stack, {
    changeNote: "Initial seed from content/stack.json",
    skipRevalidate: true,
  });

  const projects = loadLocalProjectsRaw(rootDir);
  for (const project of projects) {
    const nextProject = { ...project };
    if (r2Ready) {
      if (project.icon) {
        const iconAsset = await uploadOrReuseLocalMedia({
          rootDir,
          publicRelPath: project.icon,
          slot: "project_icon",
          entityKey: project.slug,
          force,
        });
        if (iconAsset) {
          nextProject.icon = iconAsset.url;
          nextProject.iconAssetId = iconAsset.id;
        }
      }
      if (project.thumbnail) {
        const thumbAsset = await uploadOrReuseLocalMedia({
          rootDir,
          publicRelPath: project.thumbnail,
          slot: "project_thumbnail",
          entityKey: project.slug,
          force,
        });
        if (thumbAsset) {
          nextProject.thumbnail = thumbAsset.url;
          nextProject.thumbnailAssetId = thumbAsset.id;
        }
      }
    }

    await upsertProjectAdmin(nextProject, {
      changeNote: `Initial seed from content/projects/${project.slug}.json`,
      skipRevalidate: true,
      syncFeatured: false,
    });
  }

  const experiences = loadLocalExperienceRaw(rootDir);
  await replaceExperiencesAdmin(experiences, {
    changeNote: "Initial seed from content/experience.json",
    skipRevalidate: true,
  });

  const achievements = loadLocalAchievementsRaw(rootDir);
  await replaceAchievementsAdmin(achievements, {
    changeNote: "Initial seed from content/achievements.json",
    skipRevalidate: true,
  });

  const initialFeatured: FeaturedItemConfig[] = projects
    .filter((project) => project.featured)
    .map((project, idx) => ({
      slug: `project-${project.slug}`,
      kind: "project",
      refSlug: project.slug,
      order: idx + 1,
      visible: project.visible !== false,
    }));

  await replaceFeaturedItemsAdmin(initialFeatured, {
    changeNote: "Initial featured items seeded from featured projects",
    skipRevalidate: true,
  });

  const snapshot = await createSiteSnapshot(
    "v1-initial-seed",
    "Initial portfolio state imported from /content JSON and /public assets"
  );

  console.log(
    `✓ Seeded MongoDB (${socials.length} socials, ${stack.length} stack categories, ${projects.length} projects, ${experiences.length} experiences, ${achievements.length} achievements, ${initialFeatured.length} featured items).`
  );
  console.log(`✓ Created site snapshot "${snapshot.label}" (${snapshot.id}).`);

  const client = await getMongoClient();
  await client.close();
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exit(1);
});
