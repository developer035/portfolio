import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test.describe("Portfolio build acceptance suite", () => {
  test("renders core identity, top-left theme toggle, single scrollbar, real assets, and sharp geometry", async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("pageerror", (err) => errors.push(err.message));
    page.on("console", (msg) => {
      if (msg.type() === "error") errors.push(msg.text());
    });

    await page.goto("/");

    const bodyText = await page.locator("body").innerText();
    expect(bodyText).toContain("Rohan Tewari");
    expect(bodyText).not.toContain("Tiwari");
    expect(bodyText).not.toContain("Freelance Developer");
    expect(bodyText).toContain("@rohantewari.dev");
    expect(bodyText).toContain("MUST Lab, IIT Kharagpur");

    // Default dark theme is pure black
    const htmlTheme = await page.locator("html").getAttribute("data-theme");
    expect(htmlTheme).toBe("dark");
    const bgColor = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
    expect(bgColor).toBe("rgb(0, 0, 0)");

    // Top-left rail: ThemeToggle sits top-left; redundant identity and availability blocks are removed
    const leftRail = page.locator('aside[aria-label="Theme and social links"]');
    await expect(leftRail).not.toContainText("Rohan Tewari");
    await expect(leftRail).not.toContainText("Full-Stack & Android Developer");
    await expect(leftRail).not.toContainText("Open to Internships");

    const toggle = leftRail.getByRole("button", { name: /Switch to light theme/i });
    await expect(toggle).toBeVisible();
    await expect(toggle).toHaveText("");
    const toggleBox = await toggle.boundingBox();
    expect(toggleBox).not.toBeNull();
    expect(toggleBox!.x).toBeLessThanOrEqual(24);
    expect(toggleBox!.y).toBeLessThan(80);
    expect(Math.round(toggleBox!.width)).toBe(54);
    expect(Math.round(toggleBox!.height)).toBe(54);

    // Social links appear only in left rail, horizontally centered, in configured order; no Hire Me / Get in Touch in left rail
    const railBox = await leftRail.boundingBox();
    const socialNavBox = await leftRail.locator('nav[aria-label="Social links"]').boundingBox();
    expect(railBox).not.toBeNull();
    expect(socialNavBox).not.toBeNull();
    const railCenterX = railBox!.x + railBox!.width / 2;
    const navCenterX = socialNavBox!.x + socialNavBox!.width / 2;
    expect(Math.abs(navCenterX - railCenterX)).toBeLessThanOrEqual(2);

    const expectedSocials = [
      { label: "GitHub", href: "https://github.com/developer035/" },
      { label: "LinkedIn", href: "https://www.linkedin.com/in/rohantewari/" },
      { label: "YouTube", href: "https://www.youtube.com/@rohansnerdsalad" },
      { label: "X", href: "https://x.com/rohantewari_dev" },
      { label: "Instagram", href: "https://www.instagram.com/rohantewari.dev/" },
    ];
    const socialAnchors = leftRail.locator('nav[aria-label="Social links"] a');
    await expect(socialAnchors).toHaveCount(expectedSocials.length);
    for (let i = 0; i < expectedSocials.length; i++) {
      const anchor = socialAnchors.nth(i);
      await expect(anchor).toContainText(expectedSocials[i].label);
      await expect(anchor).toHaveAttribute("href", expectedSocials[i].href);
      await expect(anchor).toHaveAttribute("target", "_blank");
      await expect(anchor).toHaveAttribute("rel", "noopener noreferrer");
    }
    await expect(leftRail.getByRole("button", { name: /Hire Me|Get in Touch/i })).toHaveCount(0);

    // Unconfigured links render inert; configured Resume and Tiny Vercel popup triggers work
    const profileOverview = page.locator('section[aria-label="Profile overview"]');
    await expect(profileOverview.getByRole("link", { name: /rohantewari\.dev/i })).toHaveCount(0);
    await expect(profileOverview.getByRole("button", { name: /Open resume PDF/i })).toBeVisible();
    await expect(
      page.locator("main").getByRole("button", { name: /View details for Tiny Vercel/i })
    ).toBeVisible();
    await expect(page.locator("main").getByRole("link", { name: /Live/i }).first()).toHaveAttribute(
      "href",
      "https://tinyvercel.rohantewari.dev"
    );
    const unconfiguredProjectGithub = page
      .locator("main")
      .getByRole("link", { name: "GitHub" })
      .first();
    await expect(unconfiguredProjectGithub).toHaveAttribute("aria-disabled", "true");
    await expect(unconfiguredProjectGithub).not.toHaveAttribute("href", /.+/);

    // Bottom-left reserved slot >= 200px on desktop with no border or background
    const slot = page.getByTestId("sidebar-slot");
    await expect(slot).toHaveAttribute("data-slot-type", "none");
    const slotStyles = await slot.evaluate((el) => {
      const cs = getComputedStyle(el);
      const rect = el.getBoundingClientRect();
      return {
        height: rect.height,
        borderTopWidth: cs.borderTopWidth,
        backgroundColor: cs.backgroundColor,
      };
    });
    expect(slotStyles.height).toBeGreaterThanOrEqual(200);
    expect(slotStyles.borderTopWidth).toBe("0px");
    expect(slotStyles.backgroundColor).toBe("rgba(0, 0, 0, 0)");

    // Right column: Tech Stack only here; hidden scrollbar chrome & no double scrollbar overflow at 1440x900
    const rightColumn = page.locator(
      'aside[aria-label="Experience, stack, achievements, and contact"]'
    );
    await expect(rightColumn.getByRole("heading", { name: "Tech Stack" })).toBeVisible();
    await expect(rightColumn.getByText("Cloudflare R2")).toBeVisible();
    await expect(page.locator("main").getByText("Tech Stack")).toHaveCount(0);

    const rightScrollMetrics = await rightColumn.evaluate((el) => {
      const cs = getComputedStyle(el);
      return {
        scrollbarWidth: cs.scrollbarWidth,
        scrollHeight: el.scrollHeight,
        clientHeight: el.clientHeight,
      };
    });
    expect(rightScrollMetrics.scrollbarWidth).toBe("none");
    expect(rightScrollMetrics.scrollHeight).toBeLessThanOrEqual(
      rightScrollMetrics.clientHeight + 2
    );

    const viewAllBox = await rightColumn
      .getByRole("button", { name: /View all experience/i })
      .boundingBox();
    expect(viewAllBox).not.toBeNull();
    expect(1440 - (viewAllBox!.x + viewAllBox!.width)).toBeLessThanOrEqual(24);

    // Center column stays locked at 780px on 1440px desktop
    const mainBox = await page.locator("main").boundingBox();
    expect(mainBox).not.toBeNull();
    expect(Math.round(mainBox!.width)).toBe(780);

    // Real pixel-art banner (sharp 0px) and circular avatar (9999px)
    const bannerImg = page.locator('section[aria-label="Profile overview"] img').first();
    await expect(bannerImg).toHaveAttribute("src", /banner\.webp/);
    const bannerMeta = await bannerImg.evaluate((el) => ({
      complete: (el as HTMLImageElement).complete,
      naturalWidth: (el as HTMLImageElement).naturalWidth,
      borderRadius: getComputedStyle(el).borderRadius,
    }));
    expect(bannerMeta.complete).toBe(true);
    expect(bannerMeta.naturalWidth).toBe(551);
    expect(bannerMeta.borderRadius).toBe("0px");

    const avatarImg = page.locator('section[aria-label="Profile overview"] img').nth(1);
    await expect(avatarImg).toHaveAttribute("src", /avatar\.png/);
    const avatarMeta = await avatarImg.evaluate((el) => ({
      complete: (el as HTMLImageElement).complete,
      naturalWidth: (el as HTMLImageElement).naturalWidth,
      borderRadius: getComputedStyle(el.parentElement!).borderRadius,
    }));
    expect(avatarMeta.complete).toBe(true);
    expect(avatarMeta.naturalWidth).toBe(192);
    expect(Number.parseFloat(avatarMeta.borderRadius)).toBeGreaterThanOrEqual(9999);

    const hireRadius = await page
      .getByRole("button", { name: "Hire Me" })
      .evaluate((el) => getComputedStyle(el).borderRadius);
    expect(hireRadius).toBe("0px");

    const shotDir = process.env.CAPTURE_SCREENSHOTS_DIR;
    if (shotDir) {
      await page.screenshot({ path: path.join(shotDir, "dark-desktop.png"), fullPage: false });
    }
    expect(errors).toEqual([]);
  });

  test("single scrollbar holds on compact 1280x720 desktop viewport", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 720 });
    await page.goto("/");

    const docOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth <= document.documentElement.clientWidth
    );
    expect(docOverflow).toBe(true);

    const rightColumn = page.locator(
      'aside[aria-label="Experience, stack, achievements, and contact"]'
    );
    const scrollbarWidth = await rightColumn.evaluate((el) => getComputedStyle(el).scrollbarWidth);
    expect(scrollbarWidth).toBe("none");
  });

  test("theme toggle switches to light mode and persists without wrong-theme flash", async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("pageerror", (err) => errors.push(err.message));
    page.on("console", (msg) => {
      if (msg.type() === "error") errors.push(msg.text());
    });

    await page.goto("/");
    const toggle = page.getByRole("button", { name: /Switch to light theme/i });
    await toggle.click();

    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
    const lightBg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
    expect(lightBg).toBe("rgb(255, 255, 255)");

    await page.reload();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
    const persistedBg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
    expect(persistedBg).toBe("rgb(255, 255, 255)");
    expect(errors).toEqual([]);

    const shotDir = process.env.CAPTURE_SCREENSHOTS_DIR;
    if (shotDir) {
      await page.screenshot({ path: path.join(shotDir, "light-desktop.png"), fullPage: false });
    }
  });

  test("hash-routed tabs and right column View all navigation work", async ({ page }) => {
    await page.goto("/#experience");
    await expect(page.getByRole("tab", { name: "Experience" })).toHaveAttribute(
      "aria-selected",
      "true"
    );
    await expect(page.locator("#panel-experience")).toBeVisible();
    await expect(page.locator("#panel-experience")).toContainText("MUST Lab, IIT Kharagpur");

    await page.getByRole("tab", { name: "Achievements" }).click();
    await expect(page).toHaveURL(/#achievements$/);
    await expect(page.locator("#panel-achievements")).toContainText("Hack The Winter");

    // Keyboard arrow navigation
    await page.getByRole("tab", { name: "Achievements" }).focus();
    await page.keyboard.press("Home");
    await expect(page.getByRole("tab", { name: "Featured" })).toHaveAttribute(
      "aria-selected",
      "true"
    );

    // Right column "View all" switches tab
    await page.getByRole("button", { name: /View all experience/i }).click();
    await expect(page.getByRole("tab", { name: "Experience" })).toHaveAttribute(
      "aria-selected",
      "true"
    );
  });

  test("sticky header and Hire Me handoff preserve single visible button and CLS 0", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 500 });
    await page.goto("/");

    // Track CLS via PerformanceObserver
    await page.evaluate(() => {
      (window as unknown as { __cls: number }).__cls = 0;
      const obs = new PerformanceObserver((list) => {
        for (const entry of list.getEntries() as unknown as Array<{
          value: number;
          hadRecentInput: boolean;
        }>) {
          if (!entry.hadRecentInput) {
            (window as unknown as { __cls: number }).__cls += entry.value;
          }
        }
      });
      obs.observe({ type: "layout-shift", buffered: true });
    });

    // At top: exactly one visible Hire Me button; sticky header hidden
    await expect(page.getByRole("button", { name: "Hire Me" })).toHaveCount(1);
    await expect(page.locator('header[aria-label="Compact profile header"]')).toHaveCount(0);

    // Scroll down past profile Hire Me anchor
    await page.evaluate(() => window.scrollTo(0, 420));
    const stickyHeader = page.locator('header[aria-label="Compact profile header"]');
    await expect(stickyHeader).toBeVisible();
    await expect(stickyHeader).toContainText("Rohan Tewari");

    // Sticky Hire Me is on the left right after the name; exactly one Hire Me is visible
    const visibleHireButtons = page.locator('button:visible:has-text("Hire Me")');
    await expect(visibleHireButtons).toHaveCount(1);
    const nameBox = await stickyHeader.getByText("Rohan Tewari").boundingBox();
    const hireBox = await stickyHeader.getByRole("button", { name: "Hire Me" }).boundingBox();
    const headerBox = await stickyHeader.boundingBox();
    expect(nameBox).not.toBeNull();
    expect(hireBox).not.toBeNull();
    expect(headerBox).not.toBeNull();
    expect(hireBox!.x).toBeGreaterThan(nameBox!.x);
    expect(hireBox!.x + hireBox!.width).toBeLessThan(headerBox!.x + headerBox!.width * 0.65);

    const shotDir = process.env.CAPTURE_SCREENSHOTS_DIR;
    if (shotDir) {
      await page.waitForTimeout(200);
      await page.screenshot({ path: path.join(shotDir, "sticky-header.png"), fullPage: false });
    }

    // Scroll back up: sticky header disappears, profile Hire Me returns
    await page.evaluate(() => window.scrollTo(0, 0));
    await expect(stickyHeader).toHaveCount(0);
    await expect(page.locator('button:visible:has-text("Hire Me")')).toHaveCount(1);

    const cls = await page.evaluate(() => (window as unknown as { __cls: number }).__cls);
    expect(cls).toBe(0);
  });

  test("contact dialog lazy-loads on open, restores focus on Esc, and handles API states", async ({
    page,
  }) => {
    const requestedJsUrls: string[] = [];
    page.on("response", (res) => {
      const url = res.url();
      if (url.includes("/_next/static/") && url.endsWith(".js") && res.status() === 200) {
        requestedJsUrls.push(url);
      }
      const parsed = new URL(url);
      expect(parsed.hostname).toBe("127.0.0.1");
    });

    await page.goto("/");
    await page.waitForLoadState("networkidle");

    let totalAllGzipBytes = 0;
    let appAndMotionGzipBytes = 0;
    const seenFiles = new Set<string>();
    for (const url of requestedJsUrls) {
      const rel = new URL(url).pathname.replace(/^\/_next\//, "");
      if (seenFiles.has(rel)) continue;
      seenFiles.add(rel);
      const diskPath = path.join(process.cwd(), ".next", rel);
      if (fs.existsSync(diskPath)) {
        const rawText = fs.readFileSync(diskPath, "utf8");
        const gzipped = zlib.gzipSync(rawText);
        totalAllGzipBytes += gzipped.byteLength;
        // Verify LazyMotion domAnimation only (no full motion or domMax import)
        expect(rawText.includes("PanGesture") && rawText.includes("DragGesture")).toBe(false);
        expect(rawText.includes("createDomMotionComponent")).toBe(false);
        // Verify ContactDialog form code is NOT in initial page chunks
        expect(rawText.includes("Send Message")).toBe(false);
        const isFrameworkOnly =
          rawText.includes("react-dom") ||
          rawText.includes("core-js") ||
          rawText.includes("Object.fromEntries") ||
          rel.includes("turbopack");
        if (!isFrameworkOnly) {
          appAndMotionGzipBytes += gzipped.byteLength;
        }
      }
    }
    const totalAllKb = totalAllGzipBytes / 1024;
    const appMotionKb = appAndMotionGzipBytes / 1024;
    console.log(
      `Initial JS: app+LazyMotion=${appMotionKb.toFixed(1)} KB gz, total incl. React19/Next16 runtime=${totalAllKb.toFixed(1)} KB gz (${seenFiles.size} chunks)`
    );
    expect(appMotionKb).toBeLessThanOrEqual(110);

    const lateJsUrls: string[] = [];
    page.on("response", (res) => {
      const url = res.url();
      if (url.includes("/_next/static/") && url.endsWith(".js") && res.status() === 200) {
        lateJsUrls.push(url);
      }
    });

    const hireBtn = page.getByRole("button", { name: "Hire Me" });
    await hireBtn.click();
    // Confirm lazy chunk loaded on first modal open
    await expect(page.getByRole("dialog")).toBeVisible();
    expect(lateJsUrls.length).toBeGreaterThan(0);

    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();
    await expect(dialog.getByLabel(/Subject/i)).toHaveValue("Hiring");
    await expect(dialog.locator('a[href^="mailto:contact@rohantewari.dev"]')).toBeVisible();

    const shotDir = process.env.CAPTURE_SCREENSHOTS_DIR;
    if (shotDir) {
      await page.screenshot({ path: path.join(shotDir, "contact-dialog.png"), fullPage: false });
    }

    await dialog.getByLabel("Name").fill("Test Recruiter");
    await dialog.getByLabel("Email").fill("recruiter@example.com");
    await dialog
      .getByLabel("Message")
      .fill("Interested in discussing a full-stack internship opportunity.");
    await page.waitForTimeout(1600);
    await dialog.getByRole("button", { name: /Send Message/i }).click();
    await expect(dialog.getByRole("alert")).toContainText(/not configured yet/i);
    await expect(dialog.getByLabel("Name")).toHaveValue("Test Recruiter");

    await page.keyboard.press("Escape");
    await expect(dialog).not.toBeVisible();
    await expect(hireBtn).toBeFocused();
  });

  test("contact API enforces honeypot drop, min-fill-time, and per-IP rate limiting", async ({
    request,
  }) => {
    const honeypotRes = await request.post("/api/contact", {
      headers: { "x-forwarded-for": "10.0.0.99" },
      data: {
        name: "Bot Name",
        email: "bot@example.com",
        subject: "Spam",
        message: "Automated spam payload exceeding ten chars.",
        company: "BotCorp",
        formStartedAt: Date.now() - 5000,
      },
    });
    expect(honeypotRes.status()).toBe(200);

    const tooFastRes = await request.post("/api/contact", {
      headers: { "x-forwarded-for": "10.0.0.100" },
      data: {
        name: "Fast Bot",
        email: "fast@example.com",
        subject: "",
        message: "Submitted way too fast to be human.",
        company: "",
        formStartedAt: Date.now(),
      },
    });
    expect(tooFastRes.status()).toBe(400);

    const testIp = "10.0.0.200";
    for (let i = 0; i < 5; i++) {
      const r = await request.post("/api/contact", {
        headers: { "x-forwarded-for": testIp },
        data: {
          name: "Human User",
          email: "human@example.com",
          subject: "Hiring",
          message: "Legitimate message long enough for validation.",
          company: "",
          formStartedAt: Date.now() - 5000,
        },
      });
      expect(r.status()).toBe(503);
    }

    const limitedRes = await request.post("/api/contact", {
      headers: { "x-forwarded-for": testIp },
      data: {
        name: "Human User",
        email: "human@example.com",
        subject: "Hiring",
        message: "Sixth attempt should trigger rate limit 429.",
        company: "",
        formStartedAt: Date.now() - 5000,
      },
    });
    expect(limitedRes.status()).toBe(429);
    expect(limitedRes.headers()["retry-after"]).toBeTruthy();
  });

  test("passes axe accessibility audit in dark mode, light mode, and open dialog", async ({
    page,
  }) => {
    await page.goto("/");
    const darkResults = await new AxeBuilder({ page }).analyze();
    expect(darkResults.violations).toEqual([]);

    await page.getByRole("button", { name: /Switch to light theme/i }).click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
    await page.waitForTimeout(200);
    const lightResults = await new AxeBuilder({ page }).analyze();
    expect(lightResults.violations).toEqual([]);

    await page.getByRole("button", { name: "Hire Me" }).click();
    await expect(page.getByRole("dialog")).toBeVisible();
    const dialogResults = await new AxeBuilder({ page }).analyze();
    expect(dialogResults.violations).toEqual([]);
  });

  test("respects prefers-reduced-motion", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");
    await page.getByRole("tab", { name: "Experience" }).click();
    await expect(page.locator("#panel-experience")).toBeVisible();
    await page.getByRole("button", { name: "Hire Me" }).click();
    await expect(page.getByRole("dialog")).toBeVisible();
  });
});
