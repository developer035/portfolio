import fs from "node:fs";
import path from "node:path";

function toTitleCase(slug: string): string {
  return slug
    .split("-")
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

function main() {
  const args = process.argv.slice(2);
  const slugArg = args.find((arg) => !arg.startsWith("--"));

  if (!slugArg || !/^[a-z0-9-]+$/.test(slugArg)) {
    console.error(
      'Usage: pnpm new:project <slug> [--name "Display Name"] [--featured] [--details]\n' +
        "  <slug> must contain only lowercase letters, numbers, and hyphens."
    );
    process.exit(1);
  }

  const nameFlagIndex = args.indexOf("--name");
  const customName =
    nameFlagIndex !== -1 && args[nameFlagIndex + 1]
      ? args[nameFlagIndex + 1]
      : toTitleCase(slugArg);
  const featured = args.includes("--featured");
  const includeDetails = args.includes("--details");

  const rootDir = process.cwd();
  const projectsDir = path.join(rootDir, "content", "projects");
  const targetFile = path.join(projectsDir, `${slugArg}.json`);

  if (fs.existsSync(targetFile)) {
    console.error(`Error: ${targetFile} already exists.`);
    process.exit(1);
  }

  fs.mkdirSync(projectsDir, { recursive: true });

  const existingFiles = fs.readdirSync(projectsDir).filter((file) => file.endsWith(".json"));
  let maxOrder = 0;
  for (const file of existingFiles) {
    try {
      const parsed = JSON.parse(fs.readFileSync(path.join(projectsDir, file), "utf8")) as {
        order?: number;
      };
      if (typeof parsed.order === "number" && parsed.order > maxOrder) {
        maxOrder = parsed.order;
      }
    } catch {
      // Ignore malformed sibling while scaffolding
    }
  }

  const template: Record<string, unknown> = {
    slug: slugArg,
    name: customName,
    summary: "",
    thumbnail: "",
    tech: [],
    links: {
      live: "",
      github: "",
    },
    featured,
    order: maxOrder + 1,
    status: "building",
    ...(includeDetails
      ? {
          details: {
            tagline: "Short one-line subtitle",
            role: "Full-Stack Developer",
            overview: "Describe the project architecture, scope, and purpose here.",
            sections: [
              {
                heading: "Key Highlights",
                bullets: ["Add architecture or feature bullet points here."],
              },
            ],
            fullTech: ["TypeScript"],
            statusNote: "Describe current progress or deployment state here.",
          },
        }
      : {}),
  };

  fs.writeFileSync(targetFile, `${JSON.stringify(template, null, 2)}\n`, "utf8");

  const assetsDir = path.join(rootDir, "public", "projects", slugArg);
  fs.mkdirSync(assetsDir, { recursive: true });

  console.log(`✓ Created content/projects/${slugArg}.json`);
  console.log(`✓ Created public/projects/${slugArg}/`);
  console.log("");
  console.log("Next steps:");
  console.log(
    `  1. Edit content/projects/${slugArg}.json (summary <= 750 chars, tech, links, optional details popup)`
  );
  console.log(`  2. Drop optional icon/thumbnail into public/projects/${slugArg}/`);
  console.log("  3. Run `pnpm validate` to verify schema & refresh TODO_REPORT.md");
}

main();
