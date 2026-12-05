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

test("a post opens from the list with its title, cover, and body", async ({ page }) => {
  await page.goto("/blog");
  const card = page.getByRole("listitem").filter({ has: page.getByRole("heading", { level: 2 }) }).first();
  const title = (await card.getByRole("heading", { level: 2 }).textContent())!.trim();

  await card.getByRole("link").first().click();

  // A post not yet in the cache renders on the server first.
  await expect(page).toHaveURL(/\/blog\/[^/]+$/, { timeout: 15_000 });
  await expect(page).toHaveTitle(new RegExp(`^${title.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")} \\| Macondo Games$`));
  const article = page.getByRole("main");
  await expect(article.getByRole("heading", { level: 2, name: title })).toBeVisible();

  // Every picture in the post has loaded, and none was left broken.
  const images = article.locator("img");
  await expect(images.first()).toBeVisible();
  for (const image of await images.all()) {
    await image.scrollIntoViewIfNeeded();
    // The optimizer resizes a large picture on its first request, which can
    // take several seconds on a cold server.
    await expect
      .poll(() => image.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0), {
        timeout: 20_000,
      })
      .toBe(true);
  }
});

test("an unknown post shows the 404 page and is kept out of search", async ({ page }) => {
  // The first request for a slug streams before the post lookup finishes,
  // so Next keeps its 200 status and marks the page noindex instead. Later
  // requests for the same slug get a real 404. Either way it must not be indexed.
  const response = await page.goto(`/blog/no-such-post-${Date.now()}`);
  expect([200, 404]).toContain(response?.status());
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("404: Page not found");
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
});
