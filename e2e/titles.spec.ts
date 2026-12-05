import { expect, test } from "./fixtures";

// The chrome titles stay on one line when they fit and wrap only when the
// words are wider than the heading. Firefox once wrapped THE GOOD at an
// exact fit, so this runs in both browsers.

const pages = ["/", "/press", "/blog", "/contact", "/privacy"];

for (const path of pages) {
  test(`chrome titles on ${path} stay on one line when they fit`, async ({ page }) => {
    await page.goto(path);
    await page.evaluate(() => document.fonts.ready);

    const titles = page.locator("[data-letters]");
    expect(await titles.count()).toBeGreaterThan(0);

    for (const title of await titles.all()) {
      await title.scrollIntoViewIfNeeded();
      const lines = await title.evaluate((letters) => {
        const fill = letters.querySelector("[data-fill]")!;
        const range = document.createRange();
        range.selectNodeContents(fill);
        const tops = new Set([...range.getClientRects()].map((rect) => Math.round(rect.top)));
        return { lines: tops.size, wrap: letters.hasAttribute("data-wrap"), text: fill.textContent };
      });
      expect(lines, lines.text ?? "").toEqual({ lines: 1, wrap: false, text: lines.text });
    }
  });
}

test("a title wraps instead of overflowing under a reader's wide spacing", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/press");
  await page.evaluate(() => document.fonts.ready);

  // WCAG 1.4.12 text spacing: letters 0.12em, words 0.16em.
  await page.addStyleTag({
    content: "* { letter-spacing: 0.12em !important; word-spacing: 0.16em !important; }",
  });

  const title = page.getByRole("heading", { level: 1 }).locator("[data-letters]");
  await expect(title).toHaveAttribute("data-wrap", "");

  const overflow = await title.evaluate((letters) => {
    const heading = letters.parentElement!;
    return letters.getBoundingClientRect().right - heading.getBoundingClientRect().right;
  });
  expect(overflow).toBeLessThanOrEqual(1);
});
