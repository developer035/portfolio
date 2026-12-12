# Minimal Portfolio — Rohan Tewari

Minimal, X-inspired, black-first developer portfolio built with **Next.js 16 (App Router, `output: 'standalone'`)**, **TypeScript**, **Tailwind CSS v4**, **Zod**, and **Framer Motion (`LazyMotion` + `domAnimation`)**.

---

## 1. Fill in `.env.portfolio` & `content/socials.json`

Identity, contact info, bottom-left slot configuration, and mail secrets live in `.env.portfolio.example` (copy to `.env.local`), while social links live in `content/socials.json`.

1. Copy the template to `.env.local` (or edit `.env.local` directly — it is gitignored):
   ```bash
   cp .env.portfolio.example .env.local
   ```
2. Edit `content/socials.json` to add, replace, reorder, or hide (`"hidden": true`) social links without touching any component code:
   - Each entry has `key`, `label`, `url` (`https://...` or `""`), optional `icon` (defaults to `key`; falls back to a globe icon if not a built-in brand icon), and optional `hidden`.
   - Any entry with an empty `url` still renders on the page as an inert (`aria-disabled="true"`) element unless `PORTFOLIO_HIDE_UNCONFIGURED=true`.
3. Drop your resume PDF in `public/` (matching `PORTFOLIO_RESUME_PATH`, or auto-detected if there is a `.pdf` in `public/` such as `public/Rohan_Tewari Resume.pdf`).
4. Validate configuration and refresh the gap checklist (`TODO_REPORT.md`):
   ```bash
   pnpm validate
   ```

---

## 2. Add a Project in 3 Steps

Projects live as individual JSON files in `content/projects/`. Zero component edits are required to add, reorder, hide, or remove a project.

1. Scaffold a new project file (and asset folder):
   ```bash
   pnpm new:project my-project --name "My Project" --featured --details
   ```
2. Edit `content/projects/my-project.json`:
   - Fill `summary` (concise description of what the project does), `thumbnail` (optional path — or auto-detected from `public/projects/<slug>/thumbnail.*`), `tech` tags, `links.live`, `links.github`, `order`, and `featured` (`true` shows it under both **Featured** and **Projects**; `false` shows it under **Projects** only; `hidden: true` hides it completely).
   - Optional `details` object (`tagline`, `role`, `overview`, dynamic `sections` with `heading`/`body`/`bullets`/`highlights`, `fullTech`, `statusNote`) enables clicking anywhere on the project card body to open a lazy-loaded popup modal.
3. Optional media: drop `icon.png` or `thumbnail.png` into `public/projects/my-project/` (`thumbnail.*` auto-populates the rounded right-side preview slot), and run:
   ```bash
   pnpm optimize:images
   pnpm validate
   ```

---

## 3. Change Fonts

Typography is controlled in one file: `src/config/fonts.ts`.

Open `src/config/fonts.ts` and change `ACTIVE_PRESET` to one of:

- `"libre-franklin"` — Libre Franklin everywhere **[Default]**
- `"spec"` — Montserrat (headings/UI) + Roboto Serif (body)
- `"quiet"` — Geist Sans + Source Serif 4
- `"editorial"` — Inter + Newsreader
- `"all-sans"` — Geist Sans everywhere
- `"mono-accent"` — Geist Sans + Geist Mono for tech chips

All presets are loaded via `next/font/google` and self-hosted at build time with zero external runtime requests.

---

## 3b. Edit Tech Stack (`content/stack.json`)

Skills in the right panel are driven entirely by `content/stack.json` — an array of category objects (`key`, `label`, optional `hidden`, and `items` with `key`, `label`, optional `icon`, optional `hidden`). Add, rename, reorder, or hide categories and skills directly in `content/stack.json` without editing any TypeScript files.

---

## 4. Fill the Bottom-Left Slot

The bottom-left region of the left rail (`<SidebarSlot />`) is reserved empty space (`min-height: 200px` on desktop) ready for media without layout shift.

In `.env.local` (or hosting env vars):

- Empty space (default): `PORTFOLIO_SLOT_TYPE=none`
- Image:
  ```bash
  PORTFOLIO_SLOT_TYPE=image
  PORTFOLIO_SLOT_SRC="/images/my-preview.webp"
  PORTFOLIO_SLOT_TITLE="Now Exploring"
  ```
- Silent looping/playable video (never autoplays with sound):
  ```bash
  PORTFOLIO_SLOT_TYPE=video
  PORTFOLIO_SLOT_SRC="/media/demo.mp4"
  PORTFOLIO_SLOT_TITLE="Demo Clip"
  ```
- External embed (iframe):
  ```bash
  PORTFOLIO_SLOT_TYPE=embed
  PORTFOLIO_SLOT_SRC="https://..."
  PORTFOLIO_SLOT_TITLE="Embed Title"
  ```

---

## 5. Set Up the Contact Form

The contact modal submits to `POST /api/contact` on Node.js runtime and sends email through the provider adapter (`src/lib/mail/`). Secrets never reach the browser.

1. Create an API key with [Resend](https://resend.com) (`MAIL_PROVIDER=resend`).
2. Add your credentials to `.env.local` (or your hosting dashboard):
   ```bash
   MAIL_PROVIDER=resend
   MAIL_API_KEY="re_..."
   MAIL_FROM="Portfolio <noreply@rohantewari.dev>"
   MAIL_TO="contact@rohantewari.dev"
   ```
3. _(Optional)_ Enable Cloudflare Turnstile spam verification by setting both `TURNSTILE_SITE_KEY` and `TURNSTILE_SECRET`. Built-in honeypot, minimum-fill-time, and per-IP rate limiting (`5 requests / 10 min`) are always active.
4. When `MAIL_API_KEY` is empty, the form returns a clear user-facing error while preserving typed fields and keeping the `mailto:` fallback link available.

---

## 6. Deploy to Vercel

1. Push the repository to GitHub/GitLab/Bitbucket.
2. Import the project in Vercel (`pnpm install`, `pnpm build`).
3. Add your `.env.portfolio.example` keys (identity, `MAIL_*`, optional `TURNSTILE_*`) under **Project Settings → Environment Variables**. Social links are read directly from `content/socials.json`.
4. Deploy. Every `/content/*.json` error fails cleanly at build time before serving traffic.

---

## 7. Deploy with Docker (Tiny Vercel)

The app is configured with `output: 'standalone'` and a multi-stage `Dockerfile` for portable container deployments:

```bash
# Build the standalone production image
docker build -t minimal-portfolio .

# Run with runtime mail secrets and port 3000
docker run -p 3000:3000 \
  -e MAIL_PROVIDER=resend \
  -e MAIL_API_KEY=re_... \
  -e MAIL_FROM="Portfolio <noreply@rohantewari.dev>" \
  -e MAIL_TO="contact@rohantewari.dev" \
  minimal-portfolio
```

Note: Public identity/appearance keys (`PORTFOLIO_*`) and `/content/*.json` files are prerendered into static HTML during `pnpm build` inside the builder stage, so pass any customized `PORTFOLIO_*` build environment values at build time (or bake `.env.local` in CI) and keep `MAIL_*` / `TURNSTILE_SECRET` as runtime secrets.

---

## Useful Commands

| Command                   | Purpose                                                                         |
| ------------------------- | ------------------------------------------------------------------------------- |
| `pnpm dev`                | Run local dev server                                                            |
| `pnpm validate`           | Validate `.env.local` + `/content` schemas and regenerate `TODO_REPORT.md`      |
| `pnpm optimize:images`    | Optimize pixel-art avatar, animated banner, and project thumbnails with `sharp` |
| `pnpm new:project <slug>` | Scaffold a new project JSON in `content/projects/`                              |
| `pnpm build`              | Validate config/content, build production standalone bundle, copy static assets |
| `pnpm start`              | Start standalone server (`node .next/standalone/server.js`)                     |
| `pnpm typecheck`          | Run TypeScript strict type checking (`tsc --noEmit`)                            |
| `pnpm lint`               | Run ESLint                                                                      |
| `pnpm test:e2e`           | Run Playwright + axe-core end-to-end tests                                      |
# portfolio
