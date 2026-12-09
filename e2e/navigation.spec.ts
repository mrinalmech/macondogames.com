import { expect, test } from "./fixtures";

test.describe("mobile menu", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test("opens over an inert page, and Escape closes it back to the button", async ({ page }) => {
    await page.goto("/press");
    const button = page.getByRole("button", { name: "Open menu" });
    const menu = page.getByRole("navigation", { name: "Mobile" });

    await expect(menu).toBeHidden();
    await button.click();

    await expect(page.getByRole("button", { name: "Close menu" })).toHaveAttribute(
      "aria-expanded",
      "true",
    );
    await expect(menu.getByRole("link", { name: "Blog" })).toBeVisible();
    // Everything behind the menu is out of reach for keyboard and screen reader.
    await expect(page.locator("#content")).toHaveJSProperty("inert", true);
    await expect(page.locator("footer")).toHaveJSProperty("inert", true);
    // Janice's monitor sits over the page, so it leaves with it rather than
    // stay on the menu.
    const janice = page.getByRole("button", { name: "Talk to Janice", includeHidden: true });
    await expect(janice).toBeHidden();

    await page.keyboard.press("Escape");

    await expect(menu).toBeHidden();
    await expect(button).toBeFocused();
    await expect(page.locator("#content")).toHaveJSProperty("inert", false);
    await expect(janice).toBeVisible();
  });

  test("following a link closes the menu", async ({ page }) => {
    await page.goto("/press");
    await page.getByRole("button", { name: "Open menu" }).click();
    await page.getByRole("navigation", { name: "Mobile" }).getByRole("link", { name: "Contact" }).click();

    await expect(page).toHaveURL(/\/contact$/);
    await expect(page.getByRole("navigation", { name: "Mobile" })).toBeHidden();
    await expect(page.locator("#content")).toHaveJSProperty("inert", false);
  });
});

test("the skip link is the first stop and shows when focused", async ({ page }) => {
  await page.goto("/press");

  await page.keyboard.press("Tab");
  const skip = page.getByRole("link", { name: "Skip to content" });
  await expect(skip).toBeFocused();
  await expect(skip).toBeInViewport();

  // It paints above the sticky header.
  const box = (await skip.boundingBox())!;
  const onTop = await page.evaluate(
    ({ x, y }) => document.elementFromPoint(x, y)?.closest("a")?.textContent,
    { x: box.x + box.width / 2, y: box.y + box.height / 2 },
  );
  expect(onTop).toBe("Skip to content");

  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/#content$/);
});

test("the current page is marked in the header", async ({ page }) => {
  await page.goto("/blog");
  const nav = page.getByRole("navigation", { name: "Primary" });
  await expect(nav.getByRole("link", { name: "Blog" })).toHaveAttribute("aria-current", "page");
  await expect(nav.getByRole("link", { name: "Press" })).not.toHaveAttribute("aria-current");
});

test("an unknown address gets a 404 inside the site's layout", async ({ page }) => {
  const response = await page.goto("/no/such/page");

  expect(response?.status()).toBe(404);
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(page.getByRole("main")).toHaveCount(1);
  await expect(page.getByRole("heading", { level: 1 })).toHaveAccessibleName("404: Page not found");
  await expect(page.getByRole("navigation", { name: "Primary" })).toBeVisible();

  await page.getByRole("link", { name: "Back to the home page" }).click();
  await expect(page).toHaveURL(/\/$/);
});

// Moving to another page changes the channel (channel-change.tsx), over the
// page and over Janice's monitor, every time. It is a layer that takes no
// clicks, so the tests only check that it plays.
test.describe("channel change", () => {
  test("rolls on every move to another page, and not on the first page", async ({ page }) => {
    await page.goto("/press");
    const roll = page.locator("[data-channel-change]");
    const nav = page.getByRole("banner");
    await expect(roll).toHaveCount(0);

    await nav.getByRole("link", { name: "Blog" }).click();
    await expect(page).toHaveURL(/\/blog$/);
    // One over the page, one over Janice's monitor.
    await expect(roll).toHaveCount(2);

    // A page the visit has seen rolls again, from a fresh start.
    const first = await roll.first().evaluate((node) => node.getAnimations()[0]?.startTime);
    await nav.getByRole("link", { name: "Press" }).click();
    await expect(page).toHaveURL(/\/press$/);
    await expect(roll).toHaveCount(2);
    await expect
      .poll(() => roll.first().evaluate((node) => node.getAnimations()[0]?.startTime))
      .not.toBe(first);
  });

  test.describe("under reduced motion", () => {
    test.use({ reducedMotion: "reduce" });

    test("never rolls", async ({ page }) => {
      await page.goto("/press");
      await page.getByRole("banner").getByRole("link", { name: "Blog" }).click();

      await expect(page).toHaveURL(/\/blog$/);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      await expect(page.locator("[data-channel-change]")).toHaveCount(0);
    });
  });
});
