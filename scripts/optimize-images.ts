import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";

const IMAGE_EXTENSIONS = ["png", "webp", "jpg", "jpeg"];

function findOriginal(dir: string, base: string): string | null {
  for (const ext of IMAGE_EXTENSIONS) {
    const candidate = path.join(dir, `${base}.${ext}`);
    if (fs.existsSync(candidate)) {
      return candidate;
    }
  }
  return null;
}

async function generatePlaceholderAvatar(outputPath: string): Promise<void> {
  // 16x16 pixel-art geometric emblem upscaled to 128x128 with nearest-neighbor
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
        // Subtle dark border pixel
        raw[idx] = 28;
        raw[idx + 1] = 28;
        raw[idx + 2] = 31;
      } else if (isCore) {
        // Accent pixel #8192ff
        raw[idx] = 129;
        raw[idx + 1] = 146;
        raw[idx + 2] = 255;
      } else if ((x + y) % 4 === 0) {
        // Subtle pixel matrix dot #111114
        raw[idx] = 17;
        raw[idx + 1] = 17;
        raw[idx + 2] = 20;
      } else {
        // True black #000000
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
  // 96x32 pixel-art landscape grid upscaled to 1152x384 with nearest-neighbor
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

async function optimizePixelArt(inputPath: string, maxWidth: number, maxHeight: number): Promise<void> {
  const tempPath = `${inputPath}.tmp`;
  const meta = await sharp(inputPath).metadata();
  const width = meta.width ?? maxWidth;
  const height = meta.height ?? maxHeight;

  let pipeline = sharp(inputPath);
  if (width > maxWidth || height > maxHeight) {
    pipeline = pipeline.resize(maxWidth, maxHeight, {
      fit: "inside",
      kernel: sharp.kernel.nearest,
      withoutEnlargement: true,
    });
  }

  const ext = path.extname(inputPath).toLowerCase();
  if (ext === ".webp") {
    await pipeline.webp({ lossless: true, effort: 6 }).toFile(tempPath);
  } else if (ext === ".jpg" || ext === ".jpeg") {
    await pipeline.jpeg({ quality: 82, mozjpeg: true }).toFile(tempPath);
  } else {
    await pipeline.png({ palette: true, compressionLevel: 9 }).toFile(tempPath);
  }

  fs.renameSync(tempPath, inputPath);
}

async function optimizeProjectThumbnails(projectsPublicDir: string): Promise<void> {
  if (!fs.existsSync(projectsPublicDir)) return;
  const dirs = fs.readdirSync(projectsPublicDir, { withFileTypes: true }).filter((d) => d.isDirectory());

  for (const dir of dirs) {
    const folder = path.join(projectsPublicDir, dir.name);
    const files = fs.readdirSync(folder);
    for (const file of files) {
      const ext = path.extname(file).toLowerCase();
      if (![".png", ".webp", ".jpg", ".jpeg"].includes(ext)) continue;
      const fullPath = path.join(folder, file);
      const maxDim = file.startsWith("icon") ? 128 : 960;
      await optimizePixelArt(fullPath, maxDim, maxDim);
      const sizeKb = (fs.statSync(fullPath).size / 1024).toFixed(1);
      console.log(`✓ Optimized public/projects/${dir.name}/${file} (${sizeKb} KB)`);
    }
  }
}

async function main() {
  const rootDir = process.cwd();
  const imagesDir = path.join(rootDir, "public", "images");
  fs.mkdirSync(imagesDir, { recursive: true });

  const realAvatar = findOriginal(imagesDir, "avatar");
  if (realAvatar) {
    await optimizePixelArt(realAvatar, 256, 256);
    const kb = (fs.statSync(realAvatar).size / 1024).toFixed(1);
    console.log(`✓ Optimized original avatar: ${path.basename(realAvatar)} (${kb} KB)`);
  } else {
    const placeholderAvatar = path.join(imagesDir, "avatar.placeholder.png");
    await generatePlaceholderAvatar(placeholderAvatar);
    const kb = (fs.statSync(placeholderAvatar).size / 1024).toFixed(1);
    console.log(`✓ Generated pixel-art placeholder avatar: avatar.placeholder.png (${kb} KB)`);
  }

  const realBanner = findOriginal(imagesDir, "banner");
  if (realBanner) {
    await optimizePixelArt(realBanner, 1500, 500);
    const kb = (fs.statSync(realBanner).size / 1024).toFixed(1);
    console.log(`✓ Optimized original banner: ${path.basename(realBanner)} (${kb} KB)`);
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
