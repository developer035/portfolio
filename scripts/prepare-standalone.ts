import fs from "node:fs";
import path from "node:path";

function copyDir(src: string, dest: string) {
  if (!fs.existsSync(src)) return;
  fs.mkdirSync(dest, { recursive: true });
  fs.cpSync(src, dest, { recursive: true, force: true });
}

function main() {
  const rootDir = process.cwd();
  const standaloneDir = path.join(rootDir, ".next", "standalone");

  if (!fs.existsSync(standaloneDir)) {
    console.warn("Standalone output not found; skipping asset copy.");
    return;
  }

  copyDir(path.join(rootDir, "public"), path.join(standaloneDir, "public"));
  copyDir(path.join(rootDir, "content"), path.join(standaloneDir, "content"));
  copyDir(path.join(rootDir, ".next", "static"), path.join(standaloneDir, ".next", "static"));

  console.log("✓ Copied public/, content/, and .next/static/ into .next/standalone/");
}

main();
