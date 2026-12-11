import type { Page } from "@playwright/test";
import { staticRoutes } from "@/lib/static-routes";
import {
  actionThrows,
  blogPostPaths,
  expect,
  scan,
  sitemapPaths,
  stubRecaptcha,
  test,
} from "./fixtures";

// Checks that hold on every page: no axe errors, no Content Security Policy
// violations, sound metadata, and no broken internal links. The fixed pages
// come from the generated route list. Posts come from the sitemap.

const notFound = "/no/such/page";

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

// The cookie banner is left out: axe crashes Playwright's Firefox on it over
// the error page, though the same banner passes the scans above.
test("a page that throws shows the error page, with no axe violations", async ({ page }) => {
  await stubRecaptcha(page);
  // The contact form is the one way to make a page throw from the browser:
  // a server action that throws rethrows into the page.
  await actionThrows(page, "/contact", "e2e-digest");
  await page.goto("/contact");
  await page.getByLabel("Name").fill("Ada Lovelace");
  await page.getByLabel("Email").fill("ada@example.com");
  await page.getByRole("radio", { name: "Press" }).check();
  await page.getByLabel("Message").fill("A message long enough to send.");
  await page.getByRole("button", { name: "Transmit" }).click();

  await expect(page.getByRole("heading", { level: 1, name: /ERROR/ })).toBeVisible();
  await expect(page.getByText("Error reference: e2e-digest")).toBeVisible();
  expect(await scan(page)).toEqual([]);
});

// The scans above run at desktop width with reduced motion. A phone lays
// the pages out apart, with the menu, and full motion ends each reveal on
// its own last frame.
test.describe("accessibility on a phone", () => {
  test.use({ viewport: { width: 375, height: 812 }, reducedMotion: "reduce" });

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

  test("the open menu has no axe violations", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Open menu" }).click();
    await expect(page.getByRole("navigation", { name: "Mobile" })).toBeVisible();
    expect(await scan(page)).toEqual([]);
  });
});

test.describe("accessibility in full motion", () => {
  test.use({ reducedMotion: "no-preference" });

  for (const path of [...staticRoutes, notFound]) {
    test(`${path} has no axe violations once its reveals end`, async ({ page }) => {
      await page.goto(path);
      await settle(page);
      // Looping motion never ends, and the navbar's fill follows the scroll,
      // not the clock, so only the reveals are waited for.
      await page.waitForFunction(() =>
        document
          .getAnimations()
          .every(
            (animation) =>
              animation.playState !== "running" ||
              !(animation.timeline instanceof DocumentTimeline) ||
              animation.effect?.getTiming().iterations === Infinity,
          ),
      );
      expect(await scan(page)).toEqual([]);
    });
  }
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
    // The browser fires this event for everything the policy blocks.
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
    expect(site.headers()["content-security-policy"]).toContain("default-src 'self'");
    expect(site.headers()["content-security-policy-report-only"]).toBeUndefined();
    expect(site.headers()["x-frame-options"]).toBe("DENY");
    expect(site.headers()["cross-origin-opener-policy"]).toBe("same-origin");
    expect(site.headers()["strict-transport-security"]).toBe("max-age=31536000; includeSubDomains");

    const studio = await request.get("/admin");
    // The Studio's sign-in may open a provider's window and wait for its reply.
    expect(studio.headers()["cross-origin-opener-policy"]).toBeUndefined();
    expect(studio.headers()["content-security-policy"]).toBe(
      "object-src 'none'; base-uri 'self'; frame-ancestors 'none'",
    );
  });
});

test.describe("pages and links", () => {
  test("every page in the sitemap is served with a title, a description, a canonical address, and one h1", async ({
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
      // The site answers on www and blog too. Search engines index one address.
      await expect(page.locator('link[rel="canonical"]'), path).toHaveAttribute(
        "href",
        `https://macondogames.com${path === "/" ? "" : path}`,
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

  // Discord, X, Steam, and the rest show this picture when a link is shared.
  test("every page in the sitemap shares a picture that loads", async ({ page, request }) => {
    const pictures = new Set<string>();

    for (const path of await sitemapPaths(page)) {
      await page.goto(path);
      const image = page.locator('meta[property="og:image"]');
      await expect(image, path).toHaveCount(1);
      await expect(page.locator('meta[name="twitter:card"]'), path).toHaveAttribute(
        "content",
        "summary_large_image",
      );
      const url = await image.getAttribute("content");
      expect(url, path).toMatch(/^https:\/\//);
      pictures.add(url!);
    }

    // The site's own picture names the live host, so fetch it from this server.
    for (const url of pictures) {
      const { origin, pathname, search } = new URL(url);
      const target = origin === "https://macondogames.com" ? pathname + search : url;
      const response = await request.get(target);
      expect(response.status(), url).toBe(200);
      expect(response.headers()["content-type"], url).toMatch(/^image\/jpeg/);
    }
  });

  // CloudFront caches a page only when the whole of it was prerendered. A
  // hole left for the request (x-nextjs-postponed) makes Next send it
  // private and no-store, and every visitor waits on the origin in Mumbai.
  test("every page in the sitemap is prerendered whole, header and footer included", async ({
    page,
    request,
  }) => {
    const year = String(new Date().getUTCFullYear());

    for (const path of await sitemapPaths(page)) {
      const response = await request.get(path);
      expect(response.status(), path).toBe(200);
      expect(response.headers()["x-nextjs-postponed"], path).toBeUndefined();
      expect(response.headers()["cache-control"], path).toMatch(/s-maxage=\d+/);

      // The server's HTML, before any script runs, carries the real header
      // and the footer's year, not the fallbacks a hole would leave.
      const html = await response.text();
      expect(html, path).toMatch(/<header[^>]*>[\s\S]*aria-label="Primary"/);
      expect(html, path).toMatch(new RegExp(`Copyright © (?:<!-- -->)?${year}`));
      expect(html, path).not.toContain('<template id="B:');
    }
  });

  // AI tools read the site in brief from /llms.txt, and in full from
  // /llms-full.txt. Both are cached at the edge like the pages, and both
  // list every post the sitemap does.
  test("llms.txt and llms-full.txt list every post and are cached whole", async ({
    page,
    request,
  }) => {
    const posts = await blogPostPaths(page);

    for (const path of ["/llms.txt", "/llms-full.txt"]) {
      const response = await request.get(path);
      expect(response.status(), path).toBe(200);
      expect(response.headers()["content-type"], path).toMatch(/^text\/plain/);
      expect(response.headers()["x-nextjs-postponed"], path).toBeUndefined();
      expect(response.headers()["cache-control"], path).toMatch(/s-maxage=\d+/);

      const text = await response.text();
      expect(text.startsWith("# Macondo Games\n"), path).toBe(true);
      for (const post of posts) expect(text, path).toContain(`https://macondogames.com${post}`);
    }

    const brief = await (await request.get("/llms.txt")).text();
    expect(brief).toContain("(https://macondogames.com/llms-full.txt)");
  });

  test("robots.txt points crawlers at the sitemap and away from the Studio", async ({ request }) => {
    const robots = await (await request.get("/robots.txt")).text();
    expect(robots).toContain("Sitemap: https://macondogames.com/sitemap.xml");
    expect(robots).toMatch(/Disallow: \/admin/);
  });

  test("the Bluesky handle check finds the account's DID as plain text", async ({ request }) => {
    const response = await request.get("/.well-known/atproto-did");
    expect(response.status()).toBe(200);
    expect(response.headers()["content-type"]).toMatch(/^text\/plain/);
    expect(await response.text()).toMatch(/^did:plc:[a-z2-7]{24}$/);
  });
});
