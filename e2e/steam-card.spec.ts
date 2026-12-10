import { expect, test } from "./fixtures";

// The home page's Steam card is the site's own copy of Steam's store widget.
// Steam's frame cut the capsule in half in Chrome 157+, so the test checks it
// shows whole, and that both links go to the store page.
test("the Steam card shows the whole capsule and links to the store", async ({ page }) => {
  await page.goto("/");
  // The card stays hidden until its lazy pictures load, which waits for it
  // to be scrolled to, so scroll by the element rather than by its role.
  await page
    .locator("a", { hasText: "Wishlist on Steam" })
    .evaluate((link) => link.scrollIntoView({ block: "center" }));
  const wishlist = page.getByRole("link", { name: "Wishlist on Steam" });
  await expect(wishlist).toBeVisible();

  const steamUrl = "https://store.steampowered.com/app/1073970/";
  await expect(wishlist).toHaveAttribute("href", steamUrl);
  await expect(page.getByRole("link", { name: "Global Steel", exact: true })).toHaveAttribute(
    "href",
    steamUrl,
  );

  const capsule = page.locator('img[src*="capsule_231x87"]');
  await expect(capsule).toBeVisible();
  const shown = await capsule.evaluate((img: HTMLImageElement) => {
    const box = img.getBoundingClientRect();
    const clip = img.parentElement!.getBoundingClientRect();
    return {
      loaded: img.complete && img.naturalWidth > 0,
      whole: box.top >= clip.top && box.bottom <= clip.bottom,
    };
  });
  expect(shown).toEqual({ loaded: true, whole: true });
});
