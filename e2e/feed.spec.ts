import { expect, test } from "./fixtures";

// The feed in the tube loads once per visit. Moving to a post or the home
// page shows it at once, without asking the server again.

const posts = [
  {
    id: "steam-1",
    platform: "steam",
    title: "Steam test post",
    href: "https://store.steampowered.com/news/1",
    publishedAt: "2026-12-01T10:00:00.000Z",
    excerpt: "",
    image: "",
  },
  {
    id: "instagram-2",
    platform: "instagram",
    title: "Instagram test post",
    href: "https://www.instagram.com/p/2/",
    publishedAt: "2026-11-30T10:00:00.000Z",
    excerpt: "",
    image: "",
  },
];

test("the feed loads once and stays across pages", async ({ page }) => {
  let requests = 0;
  await page.route(
    (url) => url.pathname === "/api/feed",
    (route) => {
      requests += 1;
      return route.fulfill({ json: posts });
    },
  );

  const feed = page.getByRole("list", { name: "Latest from Steam and Instagram" });

  await page.goto("/blog");
  await expect(feed.getByText("Instagram test post")).toBeVisible();

  await page.getByRole("main").locator('a[href^="/blog/"]').first().click();
  await expect(page).toHaveURL(/\/blog\/[^/]+$/, { timeout: 15_000 });
  await expect(feed.getByText("Instagram test post")).toBeVisible();

  await page.getByRole("banner").getByRole("link", { name: "Macondo Games" }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(feed.getByText("Instagram test post")).toBeVisible();

  expect(requests).toBe(1);
});
