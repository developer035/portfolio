import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";

const AVATAR_EXTENSIONS = ["png", "webp", "jpg", "jpeg"];
const BANNER_EXTENSIONS = ["webp", "gif", "png", "jpg", "jpeg"];

function findFirstExisting(candidates: string[]): string | null {
  for (const file of candidates) {
    if (fs.existsSync(file)) return file;
  }
  return null;
}

function findOriginal(dir: string, base: string, exts: string[]): string | null {
  return findFirstExisting(exts.map((ext) => path.join(dir, `${base}.${ext}`)));
}

async function generatePlaceholderAvatar(outputPath: string): Promise<void> {
  const gridSize = 16;
  const raw = Buffer.alloc(gridSize * gridSize * 3);

  for (let y = 0; y < gridSize; y++) {
    for (let x = 0; x < gridSize; x++) {
      const idx = (y * gridSize + x) * 3;
      const mx = x < gridSize / 2 ? x : gridSize - 1 - x;
      const isBorder = x === 0 || y === 0 || x === gridSize - 1 || y === gridSize - 1;
      const isCore =
        (y >= 4 && y <= 6 && mx >= 4 && mx <= 6) ||
        (y >= 8 && y <= 11 && mx >= 3 && mx <= 6 && !(y === 11 && mx === 6));

      if (isBorder) {
        raw[idx] = 28;
        raw[idx + 1] = 28;
        raw[idx + 2] = 31;
      } else if (isCore) {
        raw[idx] = 129;
        raw[idx + 1] = 146;
        raw[idx + 2] = 255;
      } else if ((x + y) % 4 === 0) {
        raw[idx] = 17;
        raw[idx + 1] = 17;
        raw[idx + 2] = 20;
      } else {
        raw[idx] = 0;
        raw[idx + 1] = 0;
        raw[idx + 2] = 0;
      }
    }
  }

  await sharp(raw, { raw: { width: gridSize, height: gridSize, channels: 3 } })
    .resize(128, 128, { kernel: sharp.kernel.nearest })
    .png({ palette: true, compressionLevel: 9 })
    .toFile(outputPath);
}

async function generatePlaceholderBanner(outputPath: string): Promise<void> {
  const width = 96;
  const height = 32;
  const raw = Buffer.alloc(width * height * 3);

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = (y * width + x) * 3;
      const horizon = y >= 22;
      const star = !horizon && (x * 17 + y * 31) % 53 === 0;
      const accentPixel = !horizon && (x === 72 || x === 73) && (y === 9 || y === 10);
      const ridge =
        (y === 21 && x >= 12 && x <= 38) ||
        (y === 20 && x >= 18 && x <= 32) ||
        (y === 19 && x >= 22 && x <= 28) ||
        (y === 21 && x >= 52 && x <= 84) ||
        (y === 20 && x >= 60 && x <= 76) ||
        (y === 19 && x >= 65 && x <= 71);

      if (accentPixel) {
        raw[idx] = 129;
        raw[idx + 1] = 146;
        raw[idx + 2] = 255;
      } else if (ridge || (horizon && (x + y) % 2 === 0)) {
        raw[idx] = 24;
        raw[idx + 1] = 24;
        raw[idx + 2] = 28;
      } else if (star) {
        raw[idx] = 85;
        raw[idx + 1] = 92;
        raw[idx + 2] = 112;
      } else if (horizon) {
        raw[idx] = 10;
        raw[idx + 1] = 10;
        raw[idx + 2] = 12;
      } else {
        raw[idx] = 0;
        raw[idx + 1] = 0;
        raw[idx + 2] = 0;
      }
    }
  }

  await sharp(raw, { raw: { width, height, channels: 3 } })
    .resize(1152, 384, { kernel: sharp.kernel.nearest })
    .png({ palette: true, compressionLevel: 9 })
    .toFile(outputPath);
}

async function optimizePixelArt(
  inputPath: string,
  outputPath: string,
  maxWidth: number,
  maxHeight: number,
  cropRegion?: { left: number; top: number; width: number; height: number }
): Promise<void> {
  const tempPath = `${outputPath}.tmp`;
  const meta = await sharp(inputPath).metadata();
  const baseWidth = cropRegion?.width ?? meta.width ?? maxWidth;
  const baseHeight = cropRegion?.height ?? meta.height ?? maxHeight;

  let pipeline = sharp(inputPath);
  if (cropRegion) {
    pipeline = pipeline.extract(cropRegion);
  }
  if (baseWidth > maxWidth || baseHeight > maxHeight) {
    pipeline = pipeline.resize(maxWidth, maxHeight, {
      fit: "inside",
      kernel: sharp.kernel.nearest,
      withoutEnlargement: true,
    });
  }

  const ext = path.extname(outputPath).toLowerCase();
  if (ext === ".webp") {
    await pipeline.webp({ lossless: true, effort: 6 }).toFile(tempPath);
  } else if (ext === ".jpg" || ext === ".jpeg") {
    await pipeline.jpeg({ quality: 82, mozjpeg: true }).toFile(tempPath);
  } else {
    await pipeline.png({ palette: true, compressionLevel: 9 }).toFile(tempPath);
  }

  fs.renameSync(tempPath, outputPath);
}

async function optimizeBannerAsset(inputPath: string, imagesDir: string): Promise<void> {
  const meta = await sharp(inputPath, { animated: true }).metadata();
  const isAnimated = (meta.pages ?? 1) > 1 || path.extname(inputPath).toLowerCase() === ".gif";

  if (isAnimated) {
    const outWebp = path.join(imagesDir, "banner.webp");
    const outStatic = path.join(imagesDir, "banner-static.webp");
    const tempWebp = `${outWebp}.tmp`;
    const tempStatic = `${outStatic}.tmp`;

    const isSunsetBanner =
      (meta.width ?? 0) === 551 && (meta.pageHeight ?? meta.height ?? 0) === 309;
    let animatedPipeline = sharp(inputPath, { animated: true });
    let staticPipeline = sharp(inputPath);

    if (isSunsetBanner) {
      const crop = { left: 0, top: 58, width: 551, height: 132 };
      animatedPipeline = animatedPipeline.extract(crop);
      staticPipeline = staticPipeline.extract(crop);
    }

    await animatedPipeline.webp({ quality: 80, effort: 6 }).toFile(tempWebp);
    fs.renameSync(tempWebp, outWebp);

    await staticPipeline.webp({ lossless: true, effort: 6 }).toFile(tempStatic);
    fs.renameSync(tempStatic, outStatic);

    const webpKb = (fs.statSync(outWebp).size / 1024).toFixed(1);
    const staticKb = (fs.statSync(outStatic).size / 1024).toFixed(1);
    console.log(
      `✓ Optimized animated banner -> banner.webp (${webpKb} KB) + reduced-motion fallback banner-static.webp (${staticKb} KB)`
    );
    return;
  }

  const targetPath = path.join(imagesDir, `banner${path.extname(inputPath).toLowerCase()}`);
  await optimizePixelArt(inputPath, targetPath, 1500, 500);
  const kb = (fs.statSync(targetPath).size / 1024).toFixed(1);
  console.log(`✓ Optimized banner: ${path.basename(targetPath)} (${kb} KB)`);
}

async function optimizeProjectThumbnails(projectsPublicDir: string): Promise<void> {
  if (!fs.existsSync(projectsPublicDir)) return;
  const dirs = fs
    .readdirSync(projectsPublicDir, { withFileTypes: true })
    .filter((d) => d.isDirectory());

  for (const dir of dirs) {
    const folder = path.join(projectsPublicDir, dir.name);
    const files = fs.readdirSync(folder);
    for (const file of files) {
      const ext = path.extname(file).toLowerCase();
      if (![".png", ".webp", ".jpg", ".jpeg"].includes(ext)) continue;
      const fullPath = path.join(folder, file);
      const maxDim = file.startsWith("icon") ? 128 : 960;
      await optimizePixelArt(fullPath, fullPath, maxDim, maxDim);
      const sizeKb = (fs.statSync(fullPath).size / 1024).toFixed(1);
      console.log(`✓ Optimized public/projects/${dir.name}/${file} (${sizeKb} KB)`);
    }
  }
}

async function main() {
  const rootDir = process.cwd();
  const imagesDir = path.join(rootDir, "public", "images");
  const rawDir = path.join(rootDir, "assets-raw");
  fs.mkdirSync(imagesDir, { recursive: true });

  const avatarSource =
    findFirstExisting([
      path.join(rawDir, "Pixel Art Headphones at Sunset.png"),
      path.join(imagesDir, "Pixel Art Headphones at Sunset.png"),
    ]) ?? findOriginal(imagesDir, "avatar", AVATAR_EXTENSIONS);

  if (avatarSource) {
    const meta = await sharp(avatarSource).metadata();
    const isSunsetAvatar = (meta.width ?? 0) === 1254 && (meta.height ?? 0) === 1254;
    const targetAvatar = path.join(imagesDir, "avatar.png");
    await optimizePixelArt(
      avatarSource,
      targetAvatar,
      192,
      192,
      isSunsetAvatar ? { left: 72, top: 68, width: 1100, height: 1100 } : undefined
    );
    const placeholderAvatar = path.join(imagesDir, "avatar.placeholder.png");
    if (fs.existsSync(placeholderAvatar)) fs.unlinkSync(placeholderAvatar);
    const kb = (fs.statSync(targetAvatar).size / 1024).toFixed(1);
    console.log(`✓ Optimized avatar -> avatar.png (${kb} KB)`);
  } else {
    const placeholderAvatar = path.join(imagesDir, "avatar.placeholder.png");
    await generatePlaceholderAvatar(placeholderAvatar);
    const kb = (fs.statSync(placeholderAvatar).size / 1024).toFixed(1);
    console.log(`✓ Generated pixel-art placeholder avatar: avatar.placeholder.png (${kb} KB)`);
  }

  const bannerSource =
    findFirstExisting([
      path.join(rawDir, "Animated Sunset Meadow Writing Scene.gif"),
      path.join(imagesDir, "Animated Sunset Meadow Writing Scene.gif"),
    ]) ?? findOriginal(imagesDir, "banner", BANNER_EXTENSIONS);

  if (bannerSource) {
    await optimizeBannerAsset(bannerSource, imagesDir);
    const placeholderBanner = path.join(imagesDir, "banner.placeholder.png");
    if (fs.existsSync(placeholderBanner)) fs.unlinkSync(placeholderBanner);
  } else {
    const placeholderBanner = path.join(imagesDir, "banner.placeholder.png");
    await generatePlaceholderBanner(placeholderBanner);
    const kb = (fs.statSync(placeholderBanner).size / 1024).toFixed(1);
    console.log(`✓ Generated pixel-art placeholder banner: banner.placeholder.png (${kb} KB)`);
  }

  await optimizeProjectThumbnails(path.join(rootDir, "public", "projects"));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
