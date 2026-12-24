import fs from "node:fs";
import path from "node:path";
import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() =>
    sessionStorage.setItem("convergence-intro-seen-v1", "true"),
  );
});
test("theme follows the system until the visitor chooses one", async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.emulateMedia({ colorScheme: "light" });
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await page
    .getByRole("button", { name: "Switch to dark theme", exact: true })
    .click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
});
test("light system default, saved dark mode, tabs, case preview and document pages", async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await expect(page.locator("#panel-cs [data-project]")).toHaveCount(14);
  await page
    .getByRole("button", { name: "Switch to dark theme", exact: true })
    .click();
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.locator('[data-project="smart-write"]').click();
  await expect(
    page.getByRole("dialog", { name: "Smart Write", exact: true }),
  ).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.locator('[data-project="smart-write"]')).toBeFocused();
  await page
    .getByRole("tab", { name: "UX Design", exact: true })
    .first()
    .click();
  await page.locator('[data-project="wellness"]').click();
  await page
    .getByRole("button", {
      name: "Preview Wellness Hero - Design Sprint ↗",
      exact: true,
    })
    .click();
  await expect(
    page.getByRole("dialog", {
      name: "Wellness Hero - Design Sprint",
      exact: true,
    }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Next →", exact: true }).click();
  await expect(page.getByRole("status")).toHaveText("Page 2 of 20");
  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");
  await page.locator("#tab-ux").focus();
  await page.keyboard.press("End");
  await expect(page.locator("#tab-resume")).toBeFocused();
  await expect(page.locator("#panel-resume")).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});
test("project routes, missing project and automated accessibility", async ({
  page,
}) => {
  for (const slug of ["studymind", "mood-picker", "lotus"]) {
    await page.goto(`/projects/${slug}`);
    await expect(page.locator("h1")).toBeVisible();
  }
  await page.goto("/projects/not-a-real-project");
  await expect(
    page.getByRole("heading", { name: "That page doesn’t exist." }),
  ).toBeVisible();
  // Contrast is checked on the settled design: with reduced motion the
  // motion layer is off, so no element is caught mid-fade.
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  for (const key of ["cs", "ux", "resume"]) {
    await page.locator(`#tab-${key}`).click();
    const results = await new AxeBuilder({ page }).analyze();
    expect(
      results.violations.filter((v) =>
        ["critical", "serious"].includes(v.impact ?? ""),
      ),
    ).toEqual([]);
  }
});
test("a project card opens the project page when case content fails to load", async ({
  page,
}) => {
  await page.goto("/");
  await page.waitForLoadState("networkidle");
  // The case text is a separate chunk fetched on the first click; make it fail.
  await page.route("**/_next/static/chunks/**", (route) => route.abort());
  await page.locator('[data-project="asl"]').click();
  await expect(page).toHaveURL(/\/projects\/asl-recognition$/);
  await expect(page.locator("h1")).toContainText("ASL");
});
test("sitemap, robots and canonical links use the live site URL", async ({
  page,
  request,
}) => {
  // A literal, not an import: a typo in the default must fail this test.
  const site = (
    process.env.NEXT_PUBLIC_SITE_URL ||
    "https://hamza-rizvi-portfolio.vercel.app"
  ).replace(/\/+$/, "");
  const robots = await (await request.get("/robots.txt")).text();
  expect(robots).toContain(`Sitemap: ${site}/sitemap.xml`);
  expect(robots).toContain(`Host: ${site}`);
  const sitemap = await (await request.get("/sitemap.xml")).text();
  const locs = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  expect(locs.length).toBeGreaterThan(2);
  for (const loc of locs) {
    expect(loc === site || loc.startsWith(`${site}/`)).toBe(true);
    expect(loc.slice(site.length)).not.toContain("//");
  }
  expect(locs).toContain(`${site}/resume`);
  expect(locs).toContain(`${site}/projects/studymind`);
  expect(robots + sitemap).not.toContain("hamzarizvi.dev");
  for (const [path, canonical] of [
    ["/", site],
    ["/resume", `${site}/resume`],
    ["/projects/studymind", `${site}/projects/studymind`],
  ]) {
    await page.goto(path);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      "href",
      canonical,
    );
  }
});
test("project pages and résumé route pass axe with headings in order", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  for (const path of ["/projects/studymind", "/projects/lotus", "/resume"]) {
    await page.goto(path);
    await expect(page.locator("h1").first()).toBeVisible();
    const { violations } = await new AxeBuilder({ page }).analyze();
    expect(
      violations
        .filter(
          (v) =>
            ["critical", "serious"].includes(v.impact ?? "") ||
            v.id === "heading-order",
        )
        .map((v) => `${path}: ${v.id}`),
    ).toEqual([]);
  }
  // The dialog shares the case HTML but sits under its own h2 title, so its
  // section headings must stay h3.
  await page.goto("/");
  await page.locator('[data-project="smart-write"]').click();
  const body = page.locator("#detailBody");
  await expect(body.locator("h2")).toHaveCount(1);
  await expect(body.locator("h2")).toHaveId("detailTitle");
  expect(await body.locator("h3").count()).toBeGreaterThan(0);
});
test("replay uses the right rendition, full white ending, skip restores focus", async ({
  page,
}, testInfo) => {
  await page.goto("/");
  await page.locator("#motionButton").click();
  const video = page.locator(".intro video");
  const intro = page.getByRole("dialog", {
    name: "Computer Science and UX Design intro",
    exact: true,
  });
  // An opaque native backdrop would hide the page until the dialog unmounts.
  expect(
    await intro.evaluate(
      (node) => getComputedStyle(node, "::backdrop").backgroundColor,
    ),
  ).toBe("rgba(0, 0, 0, 0)");
  await expect(video).toHaveJSProperty("muted", true);
  await expect(video).toHaveJSProperty("paused", false);
  await expect(video).toHaveAttribute(
    "src",
    testInfo.project.name === "phone"
      ? "/convergence/intro-mobile.mp4"
      : "/convergence/intro-study.mp4",
  );
  // Check that the rendered overlay actually dissolves before it disappears.
  await expect
    .poll(
      () => intro.evaluate((node) => Number(getComputedStyle(node).opacity)),
      { timeout: 18000 },
    )
    .toBeLessThan(0.98);
  await expect(intro).toBeHidden({ timeout: 22000 });
  await expect(page.locator("#motionButton")).toBeFocused();
  await page.locator("#motionButton").click();
  await page.keyboard.press("Escape");
  await expect(page.locator("#motionButton")).toBeFocused();
});

// First-visit intro on a connection that can't keep up: the page must reveal
// itself through the Skip path and leave nothing behind.
const introName = "Computer Science and UX Design intro";
const firstVisit = (page: Page) =>
  page.addInitScript(() =>
    sessionStorage.removeItem("convergence-intro-seen-v1"),
  );
// Never answer: every intro video request stays pending, like a connection
// that has stalled before the first byte.
const holdVideo = (page: Page) =>
  page.route("**/convergence/intro-*.mp4", () => new Promise<void>(() => {}));
async function expectRevealedCleanly(page: Page) {
  await expect(page.locator("dialog.intro")).toHaveCount(0);
  expect(await page.evaluate(() => document.body.style.overflow)).toBe("");
  await expect(page.locator("#motionButton")).toBeFocused();
  expect(
    await page.evaluate(() =>
      sessionStorage.getItem("convergence-intro-seen-v1"),
    ),
  ).toBe("true");
}
test("first-visit intro reveals the page when the video stalls", async ({
  page,
}, testInfo) => {
  await firstVisit(page);
  const file = path.join(
    process.cwd(),
    "public/convergence",
    testInfo.project.name === "phone" ? "intro-mobile.mp4" : "intro-study.mp4",
  );
  const clip = fs.readFileSync(file);
  // Serve the first ~1.5 s of the clip, then let every later range hang.
  const firstChunk = 1_200_000;
  let served = false;
  await page.route("**/convergence/intro-*.mp4", async (route) => {
    if (served) return new Promise(() => {});
    served = true;
    await route.fulfill({
      status: 206,
      headers: {
        "Content-Type": "video/mp4",
        "Accept-Ranges": "bytes",
        "Content-Range": `bytes 0-${firstChunk - 1}/${clip.length}`,
        "Content-Length": String(firstChunk),
      },
      body: clip.subarray(0, firstChunk),
    });
  });
  await page.goto("/");
  const intro = page.getByRole("dialog", { name: introName, exact: true });
  await expect(intro).toBeVisible();
  // Playback really starts, then stops moving when the data runs out.
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          document.querySelector<HTMLVideoElement>(".intro video")
            ?.currentTime ?? 0,
      ),
    )
    .toBeGreaterThan(0);
  await expect(intro).toBeHidden({ timeout: 8000 });
  await expectRevealedCleanly(page);
});
test("first-visit intro reveals the page when the video never starts", async ({
  page,
}) => {
  await firstVisit(page);
  await holdVideo(page);
  await page.goto("/");
  const intro = page.getByRole("dialog", { name: introName, exact: true });
  await expect(intro).toBeVisible();
  await page.waitForTimeout(2000);
  await expect(intro).toBeVisible();
  await expect(intro).toBeHidden({ timeout: 4000 });
  await expectRevealedCleanly(page);
});
test("first-visit intro plays as before when the video is smooth", async ({
  page,
}) => {
  await firstVisit(page);
  await page.goto("/");
  const intro = page.getByRole("dialog", { name: introName, exact: true });
  await expect(intro).toBeVisible();
  await page.waitForTimeout(5000);
  await expect(intro).toBeVisible();
  expect(
    await page.evaluate(
      () =>
        document.querySelector<HTMLVideoElement>(".intro video")!.currentTime,
    ),
  ).toBeGreaterThan(3);
  await expect(intro).toBeHidden({ timeout: 15000 });
  await expectRevealedCleanly(page);
});
test("first-visit intro is skipped before loading video when data saver is on", async ({
  page,
}) => {
  await firstVisit(page);
  await page.addInitScript(() =>
    Object.defineProperty(navigator, "connection", {
      configurable: true,
      value: { saveData: true, effectiveType: "4g" },
    }),
  );
  const videoRequests: string[] = [];
  page.on("request", (request) => {
    if (request.url().endsWith(".mp4")) videoRequests.push(request.url());
  });
  await page.goto("/");
  await expect(page.locator("#motionButton")).toBeFocused();
  await expectRevealedCleanly(page);
  expect(videoRequests).toEqual([]);
});
test("a replay the visitor chose waits for the video", async ({ page }) => {
  await holdVideo(page);
  await page.goto("/");
  await page.locator("#motionButton").click();
  const intro = page.getByRole("dialog", { name: introName, exact: true });
  await expect(intro).toBeVisible();
  await page.waitForTimeout(5000);
  await expect(intro).toBeVisible();
  await page.getByRole("button", { name: "Skip intro ↗" }).click();
  await expect(intro).toBeHidden();
  await expect(page.locator("#motionButton")).toBeFocused();
});
