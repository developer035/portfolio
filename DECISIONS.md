# Architecture & Implementation Decisions

This document records the owner's resolved decisions from `PORTFOLIO_BUILD_PLAN.md`, defaults applied for open owner items, and technical choices made during execution.

---

## 1. Resolved Owner Decisions (from `PORTFOLIO_BUILD_PLAN.md`)

| Topic | Decision |
|-------|----------|
| Social links, email, resume, project links | Owner will add them later. Provide `.env.portfolio.example` (copied to `.env.local`); render everything even when empty (inert unless `PORTFOLIO_HIDE_UNCONFIGURED=true`). |
| Avatar + banner | Owner has originals; they go in `/public/images/` as `avatar.*` and `banner.*`. Until then use clearly named placeholders and list in `TODO_REPORT.md`. |
| Freelance Developer role | **Excluded**. |
| Name spelling | **Rohan Tewari** (never "Tiwari"). |
| Handle / website | `@rohantewari.dev` / `rohantewari.dev`. |
| Framer Motion | **Use it** via `LazyMotion` + `domAnimation` + `m` component only, respecting `prefers-reduced-motion`. |
| Next.js vs Astro | **Next.js** (App Router, `output: 'standalone'`), chosen for the contact API route, portability, and shared stack with the future configuration dashboard. |
| Panel / banner corners | **Sharp (`0px` radius)** everywhere via `--radius`; only the avatar is circular (`border-radius: 9999px`). |
| Tech chips | Subtle filled background (`--chip`), no outline or border. |
| Experience + Achievements tabs | **Yes**, with compact versions kept in the right column driven by the exact same records. |
| Hosting | Vercel first, later Tiny Vercel (Node server / Docker standalone). No Vercel-only APIs, no Edge runtime. |
| Contact | Email `contact@rohantewari.dev`; pop-up form (`<dialog>`) with free-tier email API adapter + fallback `mailto:` line inside the pop-up. |
| Analytics | Deferred (Vercel Analytics); leave marked comment in `layout.tsx` only. |
| Hire Me in compact header | Left of sticky header, directly after the name, shown only while the profile's Hire Me is off-screen (never two visible simultaneously). |

---

## 2. Defaults Applied for Unresolved Owner Items

| # | Item | Default Applied | Reasoning |
|---|------|-----------------|-----------|
| 1 | Email API provider | **Resend** (`MAIL_PROVIDER=resend`), API key in `MAIL_API_KEY` | Specified default in plan section 3; isolated behind `src/lib/mail/index.ts` adapter interface for zero-UI-change swapping. |
| 2 | Designation text (top-left) | `Full-Stack & Android Developer` | Specified default in plan section 3 and `.env.portfolio.example`. |
| 3 | "Hire Me" behaviour | Opens `ContactDialog` with `subject` pre-set to `"Hiring"` | Specified default in plan section 3; `Get in Touch` opens the same dialog without preset hiring subject (or general inquiry). |
| 4 | Resume PDF location | `/public/resume.pdf` (configured via `PORTFOLIO_RESUME_PATH="/resume.pdf"`) | Specified default in plan section 3; link renders inert until file exists on disk unless `PORTFOLIO_HIDE_UNCONFIGURED=true`. |
| 5 | Project descriptions & tech stacks (missing brief) | Seeded `tiny-vercel.json`, `hithobus.json`, and `drum.json` with empty `summary: ""`, empty `tech: []`, and empty `links: {}`, listed in `TODO_REPORT.md` | Plan rule 1 forbids inventing content and the earlier brief was not in the workspace; empty values render explicit unconfigured notices when `PORTFOLIO_HIDE_UNCONFIGURED=false`. |

---

## 3. Technical Decisions Made During Execution

| Area | Choice | Reasoning |
|------|--------|-----------|
| Next.js 16.5 `cacheComponents` & `reactCompiler` | Retained user's `cacheComponents: true`, `partialPrefetching: true`, and `reactCompiler: true` alongside `output: 'standalone'` | Matches initialized `create-next-app` settings while ensuring static prerendering via synchronous file/env reads (`fs.readFileSync`, `process.env`) and standalone Node/Docker portability. |
| Image preloading in Next.js 16.5 | Use `loading="eager"` + `fetchPriority="high"` / `preload` instead of deprecated `priority` prop on `next/image` | Next.js 16 deprecated `priority`; using `preload` on the LCP banner and `unoptimized` on pixel-art assets avoids resampling blur and deprecation warnings. |
| Placeholder pixel-art assets | Generate crisp pixel-art PNG placeholders (`avatar.png` and `banner.png`) via `sharp` in `public/images/` | Ensures `optimize-images.ts` works end-to-end on real raster assets, stays well under size budgets (`<=20KB` avatar, `<=150KB` banner), and preserves pixel edges (`image-rendering: pixelated`). |
| Theme initialization & React 19 Strict Mode | Inline `<script>` in `<head>` + `suppressHydrationWarning` on `<html>` + `useLayoutEffect` sync in `ThemeToggle` | Prevents wrong-theme flash before first paint in production and survives React Strict Mode's attribute reset during development remounts (per Next.js 16 docs). |
| Tailwind v4 design tokens | Map CSS variables (`--bg`, `--text`, `--accent`, `--accent-fg`, `--text-inert`, etc.) and `next/font` variables (`--font-heading`, `--font-body`, `--font-chip`) in `src/app/globals.css`; darkened light-mode `--link` from `#1b7fc4` to `#176da8` | Enables zero-runtime-CSS theme switching via `data-theme="dark" \| "light"`, ensures `--accent-fg` and `--link` exceed 4.5:1 WCAG AA contrast in both themes (`#1b7fc4` on `#ffffff` was 4.30:1; `#176da8` is 5.54:1), and avoids low-contrast `opacity` on inert links. |
| Font preset default | Keep `spec` (`Montserrat` + `Roboto Serif`) as default `ACTIVE_PRESET`, with `quiet`, `editorial`, `all-sans`, and `mono-accent` ready in `src/config/fonts.ts` | Follows plan section 5 (`spec` marked DEFAULT) while making preset switching a one-line constant change. |
| Config loading seam (`src/lib/config.ts`) | Validate `.env.portfolio` / `.env.local` keys via Zod in `src/lib/config.ts`, reading `.env.portfolio` as fallback only when env vars aren't loaded yet | Keeps `src/lib/config.ts` as the single seam for future dashboard/API config while supporting both `.env.local` (Next.js standard) and `.env.portfolio` seamlessly. |
| ContactDialog code splitting | Lazy-load `ContactForm` / `ContactDialog` internals with `next/dynamic` on first modal open | Meets section 9 budget requirement ("contact dialog code lazy-loaded on first open") without sacrificing immediate button interaction. |
| Contact API spam protection & rate limiting | Zod schema + hidden honeypot field (`company`) + minimum fill duration (`>= 2500ms`) + per-IP in-memory sliding window (`5 req / 10 min`) + optional Turnstile verification | Protects `POST /api/contact` on Node runtime without external dependencies or tracking, silently dropping honeypot bots and returning `429` when rate-limited. |
| Mail delivery via Resend | Native `fetch` to `https://api.resend.com/emails` inside `src/lib/mail/resend.ts` behind `MailAdapter` interface | Avoids extra SDK overhead in standalone output, keeps secrets strictly server-side, and returns sanitized errors without leaking provider internals or keys. |
| TypeScript script runner | Use `tsx` for `scripts/validate-config.ts`, `scripts/optimize-images.ts`, and `scripts/new-project.ts` | Zero-config TypeScript execution in Node without polluting `tsconfig.json` build targets. |
| `pnpm` script execution on Windows | Use `pnpm.cmd` in automation commands and allow `esbuild` builds in `pnpm-workspace.yaml` | Windows PowerShell ExecutionPolicy blocks `pnpm.ps1`; `esbuild` build script is needed by `tsx`. |
| Brand icons (`simple-icons` v16) | Named imports from `simple-icons` via `<BrandIcon>` (`si*` paths), plus inline 24×24 SVG path for LinkedIn in `src/lib/icons.ts` | `simple-icons` v16 and `lucide-react` v1 do not export a LinkedIn icon; storing the single path in `icons.ts` avoids adding another icon library. |
