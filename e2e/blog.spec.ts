import type { Locator, Page } from "@playwright/test";
import { blogPostPaths, expect, test } from "./fixtures";

// Posts come from the live dataset, so the tests find them through the
// sitemap instead of naming one.

test("the blog lists every published post, each linking to its page", async ({ page }) => {
  const posts = await blogPostPaths(page);
  expect(posts.length).toBeGreaterThan(0);

  await page.goto("/blog");
  await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
  for (const path of posts) {
    await expect(page.locator(`a[href="${path}"]`)).toHaveCount(1);
  }
});

// Real words cut to a length, as an editor might write at the Studio's limit.
function wordsOf(length: number) {
  const words =
    "Transformations, walk cycles and explosions: what Saturday morning cartoons taught our animators about timing, silhouettes and impact frames in Global Steel. ";
  return words.repeat(Math.ceil(length / words.length)).slice(0, length);
}

test.describe("the blog's cards", () => {
  for (const [device, viewport] of [
    ["desktop", { width: 1280, height: 900 }],
    ["phone", { width: 390, height: 844 }],
  ] as const) {
    test(`hold the same height, even for a post at the Studio's limits, on a ${device}`, async ({ page }) => {
      await page.setViewportSize(viewport);
      await page.goto("/blog");
      const cards = page.getByRole("listitem").filter({ has: page.getByRole("heading", { level: 2 }) });
      const heights = () =>
        cards.evaluateAll((items) => items.map((item) => Math.round(item.getBoundingClientRect().height)));

      const before = await heights();
      expect(new Set(before).size).toBe(1);

      // The Studio's limits, from src/sanity/lib/post-limits.ts. Real words
      // can wrap a line more than the room a card holds, and then every card
      // grows by that line together.
      const card = cards.first();
      const title = card.getByRole("heading", { level: 2 });
      const line = await title.evaluate((h) => parseFloat(getComputedStyle(h).lineHeight));
      await title.evaluate((h, text) => (h.textContent = text), wordsOf(60));
      await card.locator("p").last().evaluate((p, text) => (p.textContent = text), wordsOf(200));
      const after = await heights();
      expect(new Set(after).size).toBe(1);
      expect(after[0] - before[0]).toBeLessThanOrEqual(Math.ceil(line));
    });
  }
});

test("a post opens from the list with its title, cover, and body", async ({ page }) => {
  // The image optimizer works through one request at a time. On a fresh
  // build its cache is empty, and the other workers' pages queue dozens of
  // pictures in front of this one, so a picture here can wait many seconds.
  // This test proves the pictures are real, not how fast they arrive.
  test.slow();
  await page.goto("/blog");
  const card = page.getByRole("listitem").filter({ has: page.getByRole("heading", { level: 2 }) }).first();
  const title = (await card.getByRole("heading", { level: 2 }).textContent())!.trim();

  await card.getByRole("link").first().click();

  // A post not yet in the cache renders on the server first.
  await expect(page).toHaveURL(/\/blog\/[^/]+$/, { timeout: 15_000 });
  await expect(page).toHaveTitle(new RegExp(`^${title.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")} \\| Macondo Games$`));
  const article = page.getByRole("main");
  await expect(article.getByRole("heading", { level: 2, name: title })).toBeVisible();

  // Every picture in the post points at a real image, and none is broken.
  // The feed beside it shows Steam's and Instagram's pictures, which this
  // site does not host, so it is left out.
  const images = article.locator('img:not([aria-label="Latest from Steam and Instagram"] img)');
  await expect(images.first()).toBeVisible();
  const sources = new Set<string>();
  for (const image of await images.all()) {
    await image.scrollIntoViewIfNeeded();
    // A lazy picture picks its file once it comes into view.
    const html = await image.evaluate((img) => img.outerHTML.slice(0, 200));
    await expect
      .poll(() => image.evaluate((img: HTMLImageElement) => img.currentSrc), {
        message: `no file chosen for ${html}`,
        timeout: 15_000,
      })
      .not.toBe("");
    sources.add(await image.evaluate((img: HTMLImageElement) => img.currentSrc));
  }

  // Asking for the headers proves each address serves an image without
  // waiting on the download. A large animated picture from Sanity's CDN can
  // take many seconds to reach a CI runner.
  for (const src of sources) {
    const response = await page.request.head(src);
    expect(response.status(), src).toBe(200);
    expect(response.headers()["content-type"], src).toMatch(/^image\//);
  }

  // A picture the browser gave up on is complete with no size. One still
  // downloading is not complete yet, which is fine.
  const broken = await images.evaluateAll((all) =>
    (all as HTMLImageElement[])
      .filter((img) => img.complete && img.naturalWidth === 0)
      .map((img) => img.currentSrc),
  );
  expect(broken).toEqual([]);
});

test("an unknown post shows the 404 page and is kept out of search", async ({ page }) => {
  // The first request for a slug streams before the post lookup finishes,
  // so Next keeps its 200 status and marks the page noindex instead. Later
  // requests for the same slug get a real 404. Either way it must not be indexed.
  const response = await page.goto(`/blog/no-such-post-${Date.now()}`);
  expect([200, 404]).toContain(response?.status());
  await expect(page.getByRole("heading", { level: 1 })).toHaveAccessibleName("404: Page not found");
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
});

test("the blog stays on screen when code it loads later fails to arrive", async ({ page }) => {
  // <SanityLive> fetches its client code after the page has loaded. On a
  // busy server that chunk timed out, and the error replaced the whole page
  // with Next's bare error document. Every chunk the page's own HTML does
  // not name is refused here.
  const html = await (await page.request.get("/blog")).text();
  const refused: string[] = [];
  await page.route("**/_next/static/chunks/*.js", (route) => {
    const file = new URL(route.request().url()).pathname.split("/").pop()!;
    if (html.includes(file)) return route.continue();
    refused.push(file);
    return route.abort();
  });

  await page.goto("/blog");
  await expect.poll(() => refused.length, { message: "no chunk was loaded after the page" }).toBeGreaterThan(0);
  // Give a failed load time to reach the page.
  await page.waitForLoadState("networkidle");

  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(page).toHaveTitle(/^Blog \| Macondo Games$/);
  await expect(page.getByRole("main")).toBeVisible();
  await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
});

// The live dataset decides which posts have clips, so the tests find one.
// It reads the rendered page: the first request for a post the server has not
// cached yet streams its body in after the shell.
async function postWithClip(page: Page) {
  for (const path of await blogPostPaths(page)) {
    await page.goto(path);
    await expect(page.getByRole("main").getByRole("heading", { level: 2 }).first()).toBeVisible();
    if ((await page.locator("article video").count()) > 0) return path;
  }
  return null;
}

test.describe("a post's clips", () => {
  test.slow();

  test("play once they come into view, from a real MP4", async ({ page }) => {
    const path = await postWithClip(page);
    test.skip(!path, "no post has a clip");

    await page.goto(path!);
    const clips = page.locator("article video");
    const last = clips.last();
    // A clip far down the page downloads nothing yet.
    expect(await last.evaluate((clip: HTMLVideoElement) => clip.readyState)).toBe(0);

    const first = clips.first();
    await first.scrollIntoViewIfNeeded();
    await expect
      .poll(() => first.evaluate((clip: HTMLVideoElement) => !clip.paused && clip.currentTime > 0), {
        timeout: 20_000,
      })
      .toBe(true);

    const src = await first.locator("source").getAttribute("src");
    const response = await page.request.head(src!);
    expect(response.status()).toBe(200);
    expect(response.headers()["content-type"]).toBe("video/mp4");

    // The clip reads as a picture with its description.
    await expect(first.locator("xpath=..")).toHaveAttribute("role", "img");
    await expect(first.locator("xpath=..")).toHaveAttribute("aria-label", /\S/);
  });

  test("stand at 22rem, centred, when taller than wide", async ({ page }) => {
    // A tall clip at the column's full width ran several screens down.
    let tall: Locator | null = null;
    for (const path of await blogPostPaths(page)) {
      await page.goto(path);
      await expect(page.getByRole("main").getByRole("heading", { level: 2 }).first()).toBeVisible();
      for (const frame of await page.locator("article figure > span:has(> video)").all()) {
        const box = await frame.boundingBox();
        if (box && box.height > box.width) {
          tall = frame;
          break;
        }
      }
      if (tall) break;
    }
    test.skip(!tall, "no post has a tall clip");

    const frame = (await tall!.boundingBox())!;
    const figure = (await tall!.locator("xpath=..").boundingBox())!;
    expect(frame.width).toBeCloseTo(22 * 16, 0);
    expect(frame.x - figure.x).toBeCloseTo(figure.x + figure.width - (frame.x + frame.width), 0);
  });

  test("hold still on the poster under reduced motion", async ({ page }) => {
    const path = await postWithClip(page);
    test.skip(!path, "no post has a clip");

    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto(path!);
    const first = page.locator("article video").first();
    await first.scrollIntoViewIfNeeded();
    const poster = first.locator("xpath=../img");
    await expect(poster).toBeVisible();
    await expect.poll(() => poster.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0)).toBe(true);

    // Long enough for a clip that was going to start to have started.
    await page.waitForTimeout(1500);
    expect(await first.evaluate((clip: HTMLVideoElement) => clip.paused && clip.readyState === 0)).toBe(true);
  });
});

test.describe("a post's pictures on a phone", () => {
  test.use({ viewport: { width: 375, height: 812 }, deviceScaleFactor: 2 });
  test.slow();

  test("load a file sized for the column, not the full upload", async ({ page }) => {
    // A picture in the body once left out `sizes`, so the browser fetched a
    // 1920-pixel file for a picture 232 pixels wide.
    let checked = 0;
    for (const path of await blogPostPaths(page)) {
      await page.goto(path);
      const pictures = page.locator('article figure img[src*="/_next/image"]');
      await expect(page.getByRole("main").getByRole("heading", { level: 2 }).first()).toBeVisible();
      for (const picture of await pictures.all()) {
        await picture.scrollIntoViewIfNeeded();
        await expect
          .poll(() => picture.evaluate((img: HTMLImageElement) => img.currentSrc), { timeout: 15_000 })
          .not.toBe("");
        const { chosen, painted } = await picture.evaluate((img: HTMLImageElement) => ({
          chosen: Number(new URL(img.currentSrc).searchParams.get("w")),
          painted: img.getBoundingClientRect().width * devicePixelRatio,
        }));
        expect(chosen, `${path}: ${chosen}w file for ${Math.round(painted)} device pixels`).toBeLessThanOrEqual(
          painted * 2.5,
        );
        checked++;
      }
      if (checked > 0) break;
    }
    test.skip(checked === 0, "no post has a picture in its body");
  });
});

test("a post's text column is no narrower on a tablet than on a large phone", async ({ page }) => {
  // Beside the side tube, a 700px window once left the text 285px wide,
  // less than a 480px phone gave it.
  const [path] = await blogPostPaths(page);
  const column = async (width: number) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(path);
    const body = page.getByRole("main").locator("article p").first();
    await expect(body).toBeVisible();
    return (await body.boundingBox())!.width;
  };
  const phone = await column(480);
  for (const width of [700, 900]) {
    expect(await column(width), `${width}px`).toBeGreaterThanOrEqual(phone);
  }
});

test("the first monitor's pieces load ahead of the cover inside it", async ({ page }) => {
  // The frame waits for the bezel and plates, not for the cover, which shows
  // a blurred preview. A preloaded cover took a slow phone's bandwidth first
  // and held the whole monitor back by seconds.
  await page.goto("/blog");
  const preloads = await page
    .locator('link[rel="preload"][as="image"]')
    .evaluateAll((links) => links.map((link) => link.getAttribute("imagesrcset") ?? link.getAttribute("href") ?? ""));
  expect(preloads.some((set) => set.includes("monitor"))).toBe(true);
  expect(preloads.filter((set) => set.includes("cdn.sanity.io"))).toEqual([]);

  const cover = page.getByRole("main").locator("img[data-preview]").first();
  await expect(cover).toHaveAttribute("loading", "eager");
  await expect(cover).toHaveAttribute("fetchpriority", "low");
});
