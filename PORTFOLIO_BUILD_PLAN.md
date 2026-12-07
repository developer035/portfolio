# PORTFOLIO BUILD PLAN (v2) — Agent Execution Spec

**Owner:** Rohan Tewari (spelling is **Tewari**, never "Tiwari")
**Target:** minimal, X-inspired, black-first developer portfolio
**Scope of this run:** desktop-first build. Mobile polish is a LATER phase (only make sure the layout does not break).

---

## 0. RULES FOR THE EXECUTING AGENT (read first, obey always)

1. **Never invent content.** No fake URLs, emails, counts, roles or dates. Values come from `.env.portfolio` (site settings) or `/content` (projects, experience, achievements, stack).
2. **Never hardcode content in components.** Components only render data.
3. **Nothing is hidden when a value is missing.** Every section, link, button and field in the design renders. If a URL is not configured, the element still renders but is *inert* (no `href`, `aria-disabled="true"`, `title="Not configured yet"`), and the gap is listed in `TODO_REPORT.md`. A single flag `PORTFOLIO_HIDE_UNCONFIGURED=true` flips this to "hide instead" without code changes. Default: `false`.
4. The name is **Rohan Tewari**. The handle and domain are `@rohantewari.dev` / `rohantewari.dev` (confirmed correct).
5. **One source of truth per content type** (section 7). No duplicate rendering of the same text.
6. **Performance budgets (section 9) are requirements.** A phase is not done if they fail.
7. Finish each phase and pass its acceptance checks before the next. Commit after each phase.
8. Stay portable: the app must run on Vercel today and on the owner's own platform "Tiny Vercel" later (Node server or Docker). **No Vercel-only APIs, no Edge runtime** (details in section 2).

---

## 1. PRODUCT SUMMARY

A recruiter-facing profile modelled on X's information architecture: left identity rail, centre profile + feed, right info column. A recruiter must learn who Rohan is, what he builds, where he worked, what he has won, and how to contact him within 15–20 seconds.

Design direction (owner feedback; overrides the earlier brief and mock images):
- **Minimal, not "AI-looking".** No outlined boxes, no white-outline rounded cards. Structure comes from spacing, type and hairline dividers only.
- **Sharp corners everywhere** (banner, buttons, chips, modal). **Only the avatar is a circle.**
- **True black** background (`#000000`) in dark mode. Light theme toggle at the **top-right**.
- Pixel-art banner and avatar are the visual identity; keep them crisp (`image-rendering: pixelated`). Owner has the original files.
- Top-left: **name + designation**.
- **Reserved empty space bottom-left** for future videos/media.
- No "Now Building" card, no "Freelance Developer" role.

---

## 2. TECH STACK, WITH THE BENEFIT OF EACH CHOICE

All choices below are now **decided**. Alternatives are listed so the owner can revisit.

| # | Layer | Choice | Benefit | Alternative (not used) |
|---|-------|--------|---------|------------------------|
| 1 | Framework | **Next.js (App Router), `output: 'standalone'`** | Pre-rendered HTML for the page (fast first paint, SEO) *plus* a server route for the contact form. Standalone output runs on Vercel now and in a Docker/Node container on Tiny Vercel later. Same stack the owner already uses, so the future configuration dashboard can share code and components | Astro: slightly less JS, but the Framer Motion React islands cancel most of that gain and the owner's stack is React |
| 2 | Language | **TypeScript (strict)** | Config and content errors fail at build, safe refactors | — |
| 3 | Styling | **Tailwind CSS v4 + CSS variables as design tokens** | No runtime CSS, tiny output; theme, radius and font changes are token edits | — |
| 4 | Rendering | **Server Components by default. Client components only for: theme toggle, tabs, sticky header observer, contact modal** | Almost all of the page ships as static HTML; minimal JS | — |
| 5 | Site config | **Env-style file `.env.portfolio` → loaded into `.env.local` (and the same keys in Vercel/Tiny Vercel env settings)**, validated by Zod in `src/lib/config.ts` | One easy file for every link/email/setting. Because platforms already accept env vars, the future dashboard only needs to write these same keys. `src/lib/config.ts` is the single seam: later it can read from an API instead of env with no component changes | JSON config file |
| 6 | Content | **JSON files in `/content` validated by Zod at build** (projects one-file-each, experience, achievements, stack) | Add/remove a project = add/delete one file. Typos fail the build, not production | MDX (use later if long case studies are wanted) |
| 7 | Animation | **Framer Motion via `LazyMotion` + `domAnimation` + the `m` component only** | Owner wants Framer Motion. Using the lazy, reduced feature set keeps the cost to a few KB instead of the full ~30–50KB bundle. Used for: tab panel fade, sticky header + Hire Me handoff, modal open/close, subtle list entrance. Wrapped with `useReducedMotion` | Full `motion` import (heavier, rejected) |
| 8 | UI icons | **`lucide-react`, named imports** | Tree-shaken, ~1KB per icon | — |
| 9 | Brand icons | **`simple-icons`, only the used paths, via `<BrandIcon>`** | Lucide has no brand logos; only needed icons are bundled | — |
| 10 | Fonts | **`next/font`, configured in ONE file `src/config/fonts.ts`** | Self-hosted, no layout shift, swap by editing one line (section 5) | — |
| 11 | Theme | **Inline pre-paint script + `data-theme` + CSS variables, default dark, saved in localStorage** | No wrong-theme flash, no library | `next-themes` |
| 12 | Images | **`scripts/optimize-images.ts` (sharp) pre-optimizes avatar and banner; they use `next/image` with `unoptimized`** so Next's resampler never blurs the pixel art. Project thumbnails use the normal `next/image` pipeline with lazy loading | Fast loads, crisp pixel art | — |
| 13 | Contact | **Pop-up contact form (native `<dialog>` + Framer Motion) → `POST /api/contact` Route Handler (Node runtime) → email API through a provider adapter** | Minimal UI, no mailto dependency, API key stays server-side | `mailto:` only |
| 14 | Mail provider | **Adapter interface `src/lib/mail/index.ts`**, one file per provider (`resend.ts` implemented as default free-tier option). Selected by `MAIL_PROVIDER`. Delivers to `contact@rohantewari.dev` | Owner can swap to any free-tier email API by adding one small file; no component changes | — |
| 15 | Spam protection | **Honeypot field + minimum-fill-time check + per-IP in-memory rate limit + Zod validation.** Optional Cloudflare Turnstile via `TURNSTILE_SITE_KEY`/`TURNSTILE_SECRET` (off by default) | Free, invisible, no tracking; Turnstile fits the owner's Cloudflare setup | — |
| 16 | Package manager | **pnpm** | Fast, strict | — |
| 17 | Hosting | **Vercel first, Tiny Vercel later** (include a `Dockerfile` for standalone output now) | Zero-config deploy now, portable later | — |
| 18 | Quality gates | **ESLint, Prettier, `tsc --noEmit`, Lighthouse CI, Playwright smoke tests** | Keeps it fast over time | — |
| 19 | Analytics | **None now.** Leave one marked line in `layout.tsx`: `{/* ANALYTICS: add <Analytics /> from @vercel/analytics here later */}` | Owner adds Vercel Analytics later | — |
| 20 | Resume | **Static PDF at the path in `PORTFOLIO_RESUME_PATH`** (default `/resume.pdf`) | No server needed | — |

---

## 3. DECISIONS RECORD (owner's answers) AND REMAINING OPEN ITEMS

### Resolved
| Topic | Answer |
|-------|--------|
| Social links, email, resume, project links | Owner will add them later. Provide the env-style config file; render everything even when empty (rule 3) |
| Avatar + banner | Owner has originals; they go in `/public/images/` as `avatar.*` and `banner.*`. Until then use clearly named placeholders and list in TODO_REPORT |
| Freelance Developer role | **Excluded** |
| Name spelling | **Tewari** |
| Handle / website | `@rohantewari.dev` / `rohantewari.dev` (correct) |
| Framer Motion | **Use it** (lazy, reduced bundle) |
| Next.js vs Astro | **Next.js**, chosen for the contact API route, portability and shared stack with the future dashboard |
| Panel/banner corners | **Sharp (0 radius)**; avatar circular. Buttons and modal also sharp for consistency; one token `--radius` controls this |
| Tech chips | **Subtle filled background, no outline** |
| Experience + Achievements tabs | **Yes**, with compact versions kept in the right column from the same records |
| Hosting | Vercel, later Tiny Vercel |
| Contact | Email `contact@rohantewari.dev`; **pop-up form** with free-tier email API, with a "or email me directly" `mailto:` line inside the pop-up as fallback |
| Analytics | Later (Vercel Analytics); only the marker comment now |
| Hire Me in compact header | Left, right after the name; shown only while the profile's Hire Me is off-screen |

### Still needed from the owner (agent must NOT block on these; use the stated default and log it)
1. **Which email API** will be used (name of provider)? Default: **Resend** adapter, with the API key read from `MAIL_API_KEY`.
2. **Designation text** for top-left. Default: `Full-Stack & Android Developer`.
3. **"Hire Me" behaviour:** opens the same contact pop-up (subject pre-set to "Hiring"). Default: yes.
4. **Resume PDF** location. Default: `/public/resume.pdf` (button renders; inert until file exists).
5. Owner's note "select what's better for text tag" was unclear. Treated as "choose the best option yourself for any unspecified technical choice". Agent must record each such choice in `DECISIONS.md` with one-line reasoning.

---

## 4. REPOSITORY STRUCTURE

```
/
├─ .env.portfolio.example        ← THE FILE THE OWNER EDITS (copy to .env.local)
├─ content/                      ← project/experience/achievement/stack data
│  ├─ projects/                  ONE FILE PER PROJECT
│  │   ├─ tiny-vercel.json
│  │   ├─ hithobus.json
│  │   └─ drum.json
│  ├─ experience.json            (MUST Lab only)
│  ├─ achievements.json
│  └─ stack.json
├─ public/
│  ├─ resume.pdf
│  ├─ images/ (avatar, banner)
│  └─ projects/<slug>/ (icon, thumbnail)
├─ scripts/
│  ├─ new-project.ts             `pnpm new:project <slug>` scaffolds a project file
│  ├─ optimize-images.ts         sharp pipeline, preserves pixel art
│  ├─ validate-config.ts         validates env + content, writes TODO_REPORT.md
│  └─ ...
├─ src/
│  ├─ app/ (layout.tsx, page.tsx, globals.css, api/contact/route.ts)
│  ├─ config/ (fonts.ts, theme.ts)
│  ├─ lib/
│  │   ├─ config.ts              reads + validates .env.portfolio keys (the single seam)
│  │   ├─ content.ts             loads/validates /content
│  │   ├─ schema.ts              Zod schemas
│  │   ├─ icons.ts
│  │   └─ mail/ (index.ts, resend.ts)
│  └─ components/
│     ├─ layout/ LeftRail, RightColumn, TopBar, ThemeToggle, SidebarSlot, StickyHeader
│     ├─ profile/ Banner, Avatar, ProfileInfo, HireMeButton
│     ├─ feed/ Tabs, ProjectRow, ExperienceItem, AchievementItem
│     ├─ contact/ ContactDialog, ContactForm
│     └─ ui/ Button, TextLink, Divider, TechChip, BrandIcon, MaybeLink
├─ Dockerfile                    standalone output, for Tiny Vercel
├─ DECISIONS.md   TODO_REPORT.md   README.md
```

### `.env.portfolio.example` (create exactly these keys; empty values allowed)

```bash
# ───────── IDENTITY ─────────
PORTFOLIO_NAME="Rohan Tewari"
PORTFOLIO_HANDLE="@rohantewari.dev"
PORTFOLIO_DESIGNATION="Full-Stack & Android Developer"
PORTFOLIO_HEADLINE="Builder · Full-Stack & Android Developer"
PORTFOLIO_DESCRIPTION="I build end-to-end products — from Android apps to scalable web platforms and cloud infrastructure."
PORTFOLIO_EDUCATION="IIIT Sonepat · B.Tech IT (2024–2028)"
PORTFOLIO_WEBSITE="rohantewari.dev"
PORTFOLIO_AVAILABILITY_TEXT="Open to Internships & Full-time Roles"
PORTFOLIO_AVAILABILITY_SHOW=true

# ───────── LINKS (full https URLs; leave empty until ready) ─────────
PORTFOLIO_LINK_GITHUB=
PORTFOLIO_LINK_LINKEDIN=
PORTFOLIO_LINK_YOUTUBE=
PORTFOLIO_LINK_INSTAGRAM=
PORTFOLIO_LINK_X=

# ───────── CONTACT ─────────
PORTFOLIO_CONTACT_EMAIL="contact@rohantewari.dev"
PORTFOLIO_RESUME_PATH="/resume.pdf"

# ───────── APPEARANCE ─────────
PORTFOLIO_DEFAULT_THEME=dark            # dark | light
PORTFOLIO_HIDE_UNCONFIGURED=false       # true = hide empty links instead of rendering them inert

# ───────── BOTTOM-LEFT SLOT (reserved space) ─────────
PORTFOLIO_SLOT_TYPE=none                # none | video | image | embed
PORTFOLIO_SLOT_SRC=
PORTFOLIO_SLOT_TITLE=

# ───────── CONTACT FORM (server-side secrets, never exposed to the browser) ─────────
MAIL_PROVIDER=resend
MAIL_API_KEY=
MAIL_FROM=                              # e.g. "Portfolio <noreply@rohantewari.dev>"
MAIL_TO="contact@rohantewari.dev"
TURNSTILE_SITE_KEY=                     # optional
TURNSTILE_SECRET=                       # optional
```

Rules: secrets (`MAIL_*`, `TURNSTILE_SECRET`) are read only in the Route Handler. All other values are read in server components and passed down as props. Nothing needs the `NEXT_PUBLIC_` prefix. The same keys are set in the Vercel/Tiny Vercel dashboard in production.

### Content schemas (Zod, `src/lib/schema.ts`)

```ts
Project = {
  slug, name, summary /*<=200 chars*/, icon?, thumbnail?, tech: string[],
  links?: { live?: url, github?: url, other?: {label,url}[] },
  featured: boolean, order: number, status?: "live"|"building"|"archived",
  year?: number, hidden?: boolean
}
Experience  = { org, role, project?, start:"YYYY-MM", end:"YYYY-MM"|"present", summary?, link? }
Achievement = { title, detail?, year?, highlight?: boolean, icon?: "trophy"|"medal"|"award" }
StackItem   = { key, label, icon /*simple-icons key*/, group: "mobile"|"web"|"backend"|"infra" }
```

**Add a project:** create `content/projects/<slug>.json` (or `pnpm new:project <slug>`) and drop an image. **Remove:** delete the file or set `hidden: true`. No code edits. Invalid files fail the build with a readable path-and-message error.

Seed data (only what the owner provided):
- Projects: Tiny Vercel, HithoBus, DRUM — Sustainable Navigation (descriptions and tech lists exactly as in the brief). Links left empty.
- Experience: MUST Lab, IIT Kharagpur · Research Intern · DRUM Project · 2026-03 → 2026-05. **Nothing else.**
- Achievements: Hack The Winter — 1st Prize (National), Team Swastik, Ratelift (`highlight: true`); SIH 2025 — Finalist, Telemedicine; Hackzilla 2025; GAMEDEON GameJam 2025.
- Stack: Android, Kotlin, React, Next.js, Node.js, Spring Boot, Go, Docker, MongoDB, Google Cloud, Cloudflare R2.

---

## 5. FONTS (one-file swap)

`src/config/fonts.ts` is the only place fonts are defined. It exports `--font-heading` (name, navigation, buttons, tab labels, chip labels) and `--font-body` (descriptions and paragraphs). Tailwind reads the variables; no component names a font.

Switch by changing `ACTIVE_PRESET`:

| Preset | Heading | Body | Feel |
|--------|---------|------|------|
| `spec` (DEFAULT, from original brief) | Montserrat | Roboto Serif | geometric + classic serif |
| `quiet` (**my recommendation** for a more minimal look) | Geist Sans | Source Serif 4 | neutral, modern, very clean |
| `editorial` | Inter | Newsreader | tighter, bookish |
| `all-sans` | Geist Sans | Geist Sans | most product-like |
| `mono-accent` | Geist Sans | Geist Sans, Geist Mono for chips | developer feel |

All via `next/font/google` (self-hosted at build, variable weights, `display: swap`).

---

## 6. DESIGN TOKENS (`globals.css`)

```css
:root[data-theme="dark"]  {
  --bg:#000000; --bg-subtle:#0a0a0a; --text:#f5f6fa; --text-muted:#9aa1b0;
  --divider:#1c1c1f; --chip:#111114; --hover:#0d0d10; --accent:#8192ff; --link:#55b6f5;
}
:root[data-theme="light"] {
  --bg:#ffffff; --bg-subtle:#f6f6f7; --text:#0a0a0c; --text-muted:#5b6170;
  --divider:#e6e6ea; --chip:#f0f0f3; --hover:#f3f3f5; --accent:#4a5be0; --link:#1b7fc4;
}
:root { --radius: 0px; }
```

Rules:
- **No borders on cards, chips, buttons or panels. No outlines, shadows, gradients or glass.** Only 1px `--divider` lines between list rows and rail sections.
- Radius: `--radius: 0` everywhere; avatar `border-radius: 9999px` only.
- **Hire Me** = solid filled (accent or inverted text-on-bg). **Resume** = plain text link with a small document icon, underline on hover (no outlined button).
- **Chips** = `--chip` background, no line, subtle hover to `--hover`.
- Transitions 150–200ms (colour/background/opacity/transform only). Framer Motion honours `prefers-reduced-motion`.
- `image-rendering: pixelated` on avatar and banner.

---

## 7. LAYOUT & BEHAVIOUR (DESKTOP)

Grid `250px | minmax(0,780px) | 360px`, max width 1500px, centred. Left and right columns `position: sticky; top: 0; height: 100dvh`.

### Left rail (top → bottom)
1. Small `</>` mark, **name**, **designation** (from env).
2. Hairline divider.
3. External links: GitHub, LinkedIn, YouTube, Instagram, X, each icon + label + external indicator (`<MaybeLink>`, rule 3). **Social links appear only here.**
4. Availability: green dot + `PORTFOLIO_AVAILABILITY_TEXT`.
5. **`<SidebarSlot />`** pinned to the bottom-left: empty reserved region (min-height ≈ 200px, no border, no background). `none` renders only the space; `video` (lazy, never autoplay with sound), `image`, `embed` supported later. Must not shift layout or add JS when `none`.
6. No Hire Me / Get in Touch here.

### Top-right
**`<ThemeToggle />`** fixed top-right: sun/moon icon, accessible label, `aria-pressed`, persisted.

### Centre column
1. Banner (landscape, `object-fit: cover`, sharp corners, no overlays) with circular avatar overlapping bottom-left.
2. **Hire Me** on the profile row right of the avatar (opens the contact pop-up). **Resume** text link beside it.
3. Name, handle, headline, description, education + website line.
4. **Tabs: Featured · Projects · Experience · Achievements.** Active = 2px accent underline. Hash-routed (`#featured`…), default `featured`. All panels are server-rendered; the client toggles visibility with a short Framer Motion fade.
   - **Featured:** projects with `featured: true`, sorted by `order`.
   - **Projects:** all non-hidden projects (the archive).
   - **Experience:** full timeline from `experience.json`.
   - **Achievements:** full list from `achievements.json`.
5. Project row (X-post style): icon, name, external-link icon, 1–2 line summary, filled chips, optional "Live" / "GitHub" text links, 1px divider between rows. Hover = `--hover` background. No borders.

### Sticky compact header (IMPORTANT)
- Appears when the profile block leaves the viewport (IntersectionObserver; no scroll listeners).
- Shows **name** (plus current tab label). Black background with hairline bottom divider.
- **Hire Me appears at the LEFT of this header, directly after the name, only while the profile's Hire Me is off-screen.** When the profile one is visible again, it leaves the header. Exactly one Hire Me is visible at any time.
- Framer Motion fade/translate ≤ 150ms; width reserved so nothing jumps (CLS 0).

### Right column (compact, no cards)
1. **Experience:** compact timeline from the same record(s); "View all" switches to the Experience tab.
2. **Tech Stack:** grid of filled chips with small brand icons, grouped by `group`. **Appears only here.**
3. **Achievements:** compact list (highlighted item gets a restrained trophy icon, no colour banner); "View all" switches to the Achievements tab.
4. **Contact:** "Let's Build Something" / "Open to internships, full-time roles and collaborative projects." / **Get in Touch** button → same contact pop-up.

### Contact pop-up
- Native `<dialog>`, Framer Motion fade/scale-in ≤ 150ms, focus trap, Esc to close, returns focus to the trigger.
- Fields: name, email, message. Hidden honeypot. Optional Turnstile if keys set.
- Submit → `POST /api/contact`. States: idle, sending, success ("Thanks, I'll reply soon."), error (clear message, form content preserved).
- Always shows an "or email me directly" `mailto:` line using `PORTFOLIO_CONTACT_EMAIL`.
- Route handler: Node runtime, Zod validation, honeypot + min-fill-time + per-IP rate limit, sends through the mail adapter, never returns the API key or provider errors verbatim.

### Single-source rule
Compact right-column items and tab panels render from the same records. No text is duplicated in files. Hire Me / Get in Touch all open the one `ContactDialog`.

---

## 8. PHASED EXECUTION PLAN

### Phase 0 — Prep
Read this file; create `DECISIONS.md` (copy section 3 + each default used).
Acceptance: file exists.

### Phase 1 — Scaffold
Next.js (TS, Tailwind v4, App Router, ESLint, `src/`), `output: 'standalone'`, `Dockerfile`, pnpm, `framer-motion`, `lucide-react`, `simple-icons`, `zod`, `sharp`.
Acceptance: `pnpm build` passes; Docker image builds and serves the page.

### Phase 2 — Config + content layer
`.env.portfolio.example`, `src/lib/config.ts`, `schema.ts`, `content.ts`, `validate-config.ts` (writes `TODO_REPORT.md` listing every empty link/asset), `new-project.ts`, `MaybeLink`.
Acceptance: empty links render inert; setting `PORTFOLIO_HIDE_UNCONFIGURED=true` hides them; breaking a content field fails the build with a clear message; deleting `drum.json` removes DRUM with no code edits.

### Phase 3 — Tokens, fonts, theme
Tokens, `fonts.ts` presets, pre-paint theme script, `ThemeToggle`.
Acceptance: changing `ACTIVE_PRESET` swaps both fonts everywhere; no theme flash; WCAG AA contrast in both themes.

### Phase 4 — Layout shell
Grid, sticky rails, LeftRail, empty SidebarSlot, top-right toggle.
Acceptance: pure black dark background; bottom-left space reserved; no borders on any panel; all corners sharp except the avatar.

### Phase 5 — Profile + feed
Banner, avatar, profile info, Hire Me/Resume, tabs, rows, experience and achievement panels.
Acceptance: hash tabs work; `/#experience` opens that panel; Featured is a subset of Projects driven by `featured`; no duplicate text.

### Phase 6 — Sticky header + Hire Me handoff
Acceptance (Playwright): scroll down → header shows name + Hire Me on the left; scroll up → it leaves; never two visible; CLS 0.

### Phase 7 — Right column
Acceptance: stack only here; social links only in left rail; both compact lists driven by the same records as the tabs.

### Phase 8 — Contact pop-up + API
`ContactDialog`, `/api/contact`, mail adapter + Resend, spam protection.
Acceptance: successful send delivers to `MAIL_TO`; honeypot submissions are silently dropped; rate limit returns 429; with empty `MAIL_API_KEY` the form shows a graceful error and the mailto fallback still works.

### Phase 9 — Performance and accessibility pass
Run `optimize-images`, Lighthouse CI, axe, keyboard-only walkthrough, reduced-motion check.
Acceptance: section 9 budgets met.

### Phase 10 — Docs and handoff
README: "Fill in `.env.portfolio`", "Add a project in 3 steps", "Change fonts", "Fill the bottom-left slot", "Set up the contact form", "Deploy to Vercel", "Deploy with Docker (Tiny Vercel)". Final `TODO_REPORT.md`.
Acceptance: owner can configure and add a project using only the README.

### Deferred (do NOT start)
Mobile layout, tablet icon rail, immersive pixel-art mode, Vercel Analytics, the configuration dashboard (keep `src/lib/config.ts` as the only seam it will replace).

---

## 9. PERFORMANCE AND QUALITY BUDGETS

- Lighthouse desktop ≥ 98 Performance; 100 Accessibility, Best Practices, SEO.
- First-load JS ≤ 110 KB gzipped including Framer Motion (LazyMotion `domAnimation` only; anything above means a full `motion` import slipped in).
- LCP ≤ 1.2 s throttled, CLS = 0, TBT ≈ 0.
- Banner ≤ 150 KB, avatar ≤ 20 KB, project thumbnails ≤ 30 KB each; below-fold images lazy.
- No third-party scripts; fonts self-hosted; contact dialog code lazy-loaded on first open.
- `prefers-reduced-motion` respected; all controls keyboard reachable with visible focus; semantic landmarks.

---

## 10. DEFINITION OF DONE

- [ ] Name is "Rohan Tewari" everywhere; handle `@rohantewari.dev`.
- [ ] Dark = pure black; light toggle top-right, no flash.
- [ ] Name + designation top-left; empty reserved slot bottom-left.
- [ ] No outlined/rounded boxes; sharp corners; only the avatar is a circle; chips filled, no outline.
- [ ] Hire Me in profile normally; left of sticky header only when scrolled away; opens the contact pop-up.
- [ ] All site settings come from `.env.portfolio` keys; all projects/experience/achievements/stack from `/content`; no code edits to add or remove a project.
- [ ] Unconfigured links render inert (not hidden) unless `PORTFOLIO_HIDE_UNCONFIGURED=true`.
- [ ] Contact form works through the adapter; secrets never reach the browser.
- [ ] Fonts swappable in `src/config/fonts.ts` only.
- [ ] Runs on Vercel and as a Docker standalone build.
- [ ] No invented data; no Freelance role; `TODO_REPORT.md` lists every gap.
- [ ] Budgets in section 9 pass.
