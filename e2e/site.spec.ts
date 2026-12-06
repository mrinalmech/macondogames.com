import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { staticRoutes } from "../src/lib/static-routes";
import { blogPostPaths, expect, sitemapPaths, test } from "./fixtures";

// Checks that hold on every page: no axe errors, no Content Security Policy
// violations, sound metadata, and no broken internal links. The fixed pages
// come from the generated route list. Posts come from the sitemap.

const notFound = "/no/such/page";

async function scan(page: Page) {
  const results = await new AxeBuilder({ page })
    // Links with one name must go to one place. axe tags this rule AAA and
    // experimental, so the tags below leave it out. A rule enabled here runs
    // on top of them. options() replaces the options, so it comes first.
    .options({ rules: { "identical-links-same-purpose": { enabled: true } } })
    // Steam's store widget is Steam's markup inside its own frame. It cannot
    // be fixed here, and the frame itself carries a title.
    .exclude('iframe[src^="https://store.steampowered.com/"]')
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"])
    .analyze();
  return results.violations.map((violation) => ({
    rule: violation.id,
    impact: violation.impact,
    nodes: violation.nodes.map((node) => node.target.join(" ")),
  }));
}

async function settle(page: Page) {
  await page.evaluate(() => document.fonts.ready);
  // Lazy pictures and the feed load as they come into view.
  await page.evaluate(async () => {
    for (let y = 0; y < document.documentElement.scrollHeight; y += window.innerHeight / 2) {
      window.scrollTo(0, y);
      await new Promise((resolve) => setTimeout(resolve, 50));
    }
    window.scrollTo(0, 0);
  });
  await page.waitForLoadState("networkidle");
}

test.describe("accessibility", () => {
  // The banner is part of the page a first visitor sees, so it is scanned too.
  test.use({ consent: "unset", reducedMotion: "reduce" });

  for (const path of [...staticRoutes, notFound]) {
    test(`${path} has no axe violations`, async ({ page }) => {
      await page.goto(path);
      await settle(page);
      expect(await scan(page)).toEqual([]);
    });
  }

  test("every blog post has no axe violations", async ({ page }) => {
    for (const path of await blogPostPaths(page)) {
      await page.goto(path);
      await settle(page);
      expect(await scan(page), path).toEqual([]);
    }
  });
});

test.describe("content security policy", () => {
  // Accepting cookies loads the Analytics tag, so its hosts are checked too.
  test.use({ consent: "granted" });

  async function violations(page: Page, path: string) {
    await page.goto(path);
    await settle(page);
    return page.evaluate(() => (window as unknown as { __csp: string[] }).__csp);
  }

  test.beforeEach(async ({ page }) => {
    // The policy is Report-Only, so nothing is blocked. The browser still
    // fires this event for everything the policy would block.
    await page.addInitScript(() => {
      const seen: string[] = [];
      (window as unknown as { __csp: string[] }).__csp = seen;
      document.addEventListener("securitypolicyviolation", (event) => {
        seen.push(`${event.effectiveDirective} ${event.blockedURI}`);
      });
    });
  });

  for (const path of [...staticRoutes, notFound]) {
    test(`${path} loads nothing the policy would block`, async ({ page }) => {
      expect(await violations(page, path)).toEqual([]);
    });
  }

  test("blog posts load nothing the policy would block", async ({ page }) => {
    for (const path of await blogPostPaths(page)) {
      expect(await violations(page, path), path).toEqual([]);
    }
  });

  test("the policy header is sent on pages but not on the Studio", async ({ request }) => {
    const site = await request.get("/");
    expect(site.headers()["content-security-policy-report-only"]).toContain("default-src 'self'");
    expect(site.headers()["x-frame-options"]).toBe("DENY");

    const studio = await request.get("/admin");
    expect(studio.headers()["content-security-policy-report-only"]).toBeUndefined();
    expect(studio.headers()["content-security-policy"]).toBe(
      "object-src 'none'; base-uri 'self'; frame-ancestors 'none'",
    );
  });
});

test.describe("pages and links", () => {
  test("every page in the sitemap is served with a title, a description, and one h1", async ({
    page,
  }) => {
    for (const path of await sitemapPaths(page)) {
      const response = await page.goto(path);
      expect(response?.status(), path).toBe(200);
      await expect(page, path).toHaveTitle(/\S/);
      await expect(page.locator('meta[name="description"]'), path).toHaveAttribute(
        "content",
        /\S/,
      );
      await expect(page.getByRole("heading", { level: 1 }), path).toHaveCount(1);
      await expect(page.getByRole("main"), path).toHaveCount(1);
    }
  });

  test("every internal link on the site leads somewhere", async ({ page, request }) => {
    const targets = new Map<string, string>();

    for (const path of await sitemapPaths(page)) {
      await page.goto(path);
      const hrefs = await page
        .locator("a[href]")
        .evaluateAll((links) => links.map((link) => (link as HTMLAnchorElement).href));
      for (const href of hrefs) {
        const url = new URL(href);
        if (url.origin !== new URL(page.url()).origin) continue;
        url.hash = "";
        if (!targets.has(url.pathname + url.search)) targets.set(url.pathname + url.search, path);
      }
    }

    const broken: string[] = [];
    for (const [target, from] of targets) {
      const response = await request.get(target, { maxRedirects: 0 });
      if (response.status() >= 400) broken.push(`${target} (linked from ${from}) → ${response.status()}`);
    }
    expect(broken).toEqual([]);
  });

  // Search engines and AI answer tools read these to say what the site is.
  test("the home page, the press page, and every post describe themselves to crawlers", async ({
    page,
  }) => {
    const nodes = async () => {
      const blocks = await page
        .locator('script[type="application/ld+json"]')
        .evaluateAll((scripts) => scripts.map((script) => script.textContent ?? ""));
      expect(blocks).toHaveLength(1);
      return JSON.parse(blocks[0])["@graph"] as Record<string, unknown>[];
    };

    for (const path of ["/", "/press"]) {
      await page.goto(path);
      const graph = await nodes();
      expect(graph.map((node) => node["@type"]), path).toEqual(
        expect.arrayContaining(["Organization", "VideoGame"]),
      );
    }

    for (const path of await blogPostPaths(page)) {
      await page.goto(path);
      const post = (await nodes()).find((node) => node["@type"] === "BlogPosting");
      // The post's own title, under the blog's h1.
      const title = page.getByRole("main").getByRole("heading", { level: 2 }).first();
      expect(post?.headline, path).toBe((await title.textContent())?.trim());
      expect(post?.url, path).toBe(`https://macondogames.com${path}`);
    }
  });

  test("robots.txt points crawlers at the sitemap and away from the Studio", async ({ request }) => {
    const robots = await (await request.get("/robots.txt")).text();
    expect(robots).toContain("Sitemap: https://macondogames.com/sitemap.xml");
    expect(robots).toMatch(/Disallow: \/admin/);
  });
});
