import type { Locator, Page } from "@playwright/test";
import { staticRoutes } from "@/lib/static-routes";
import { blogPostPaths, expect, test } from "./fixtures";

// Where keyboard focus lands, a visitor has to see it. Each control's focus
// indicator changes what it covers by 3:1 or more (WCAG 1.4.11), and Janice's
// launcher, fixed in the corner, never hides the control that has focus
// (WCAG 2.4.11). Axe checks neither.

const notFound = "/no/such/page";

// Every control a visitor can tab to, marked so each can be found again.
async function controls(page: Page) {
  const count = await page.evaluate(() => {
    let n = 0;
    for (const element of document.querySelectorAll<HTMLElement>(
      "a[href], button, input:not([type=hidden]), textarea, select, summary, [tabindex]",
    )) {
      if (element.tabIndex < 0 || element.closest("[inert], [aria-hidden=true]")) continue;
      const box = element.getBoundingClientRect();
      if (box.width < 2 || box.height < 2 || getComputedStyle(element).visibility === "hidden") {
        continue;
      }
      element.dataset.focusCheck = String(n++);
    }
    return n;
  });
  return Array.from({ length: count }, (_, i) => page.locator(`[data-focus-check="${i}"]`));
}

async function label(control: Locator) {
  return control.evaluate((element) =>
    `${element.tagName.toLowerCase()} "${(element.textContent || element.getAttribute("aria-label") || "").trim().slice(0, 40)}"`,
  );
}

// How far the focus indicator stands out. Each pixel focus changes is taken
// as the contrast between its color before and after. WCAG's AAA measure
// (2.4.13) wants a 2px outline's worth of the control's edge. AA asks only
// for the contrast, and an indicator can run along a border already drawn in
// its color, as the feed's ring does along a post's picture. So this asks
// for 3:1 over half a 1px outline: an indicator that is missing, clipped, or
// only a soft glow still falls short.
async function indicatorContrast(
  page: Page,
  before: Buffer,
  after: Buffer,
  // Each line a link wraps onto is outlined on its own.
  lines: { width: number; height: number }[],
) {
  return page.evaluate(
    async ([a, b, area]) => {
      const pixels = async (base64: string) => {
        const bytes = Uint8Array.from(atob(base64), (char) => char.charCodeAt(0));
        const bitmap = await createImageBitmap(new Blob([bytes], { type: "image/png" }));
        const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
        const context = canvas.getContext("2d")!;
        context.drawImage(bitmap, 0, 0);
        return context.getImageData(0, 0, bitmap.width, bitmap.height).data;
      };
      const [rest, focused] = await Promise.all([pixels(a), pixels(b)]);
      const channel = (v: number) =>
        (v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
      const luminance = (d: Uint8ClampedArray, i: number) =>
        0.2126 * channel(d[i]) + 0.7152 * channel(d[i + 1]) + 0.0722 * channel(d[i + 2]);
      const ratios: number[] = [];
      for (let i = 0; i < rest.length; i += 4) {
        const [x, y] = [luminance(rest, i), luminance(focused, i)];
        ratios.push((Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05));
      }
      ratios.sort((p, q) => q - p);
      return ratios[Math.min(area, ratios.length) - 1];
    },
    [
      before.toString("base64"),
      after.toString("base64"),
      Math.round(lines.reduce((sum, line) => sum + line.width + line.height, 0)),
    ] as const,
  );
}

async function checkFocusRings(page: Page, path: string) {
  await page.goto(path);
  await page.waitForLoadState("networkidle");
  // Programmatic focus shows :focus-visible once the keyboard has been used.
  await page.keyboard.press("Tab");
  const viewport = page.viewportSize()!;
  const pad = 8;

  const blur = () => page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());

  for (const control of await controls(page)) {
    // Focused first, so it is measured where it shows: the skip link only
    // comes on screen with focus.
    await control.focus();
    const box = (await control.boundingBox())!;
    // Only what shows: a post in the feed's scroller can be cut by it.
    const lines = await control.evaluate((element) => {
      let clip = new DOMRect(0, 0, innerWidth, innerHeight);
      for (let node = element.parentElement; node; node = node.parentElement) {
        if (getComputedStyle(node).overflow === "visible") continue;
        const box = node.getBoundingClientRect();
        const left = Math.max(clip.left, box.left);
        const top = Math.max(clip.top, box.top);
        clip = new DOMRect(
          left,
          top,
          Math.min(clip.right, box.right) - left,
          Math.min(clip.bottom, box.bottom) - top,
        );
      }
      return [...element.getClientRects()].map((line) => ({
        width: Math.max(0, Math.min(line.right, clip.right) - Math.max(line.left, clip.left)),
        height: Math.max(0, Math.min(line.bottom, clip.bottom) - Math.max(line.top, clip.top)),
      }));
    });
    await blur();
    const x = Math.max(0, box.x - pad);
    const y = Math.max(0, box.y - pad);
    const clip = {
      x,
      y,
      width: Math.min(viewport.width, box.x + box.width + pad) - x,
      height: Math.min(viewport.height, box.y + box.height + pad) - y,
    };
    const before = await page.screenshot({ clip, animations: "disabled", caret: "hide" });
    await control.focus();
    const after = await page.screenshot({ clip, animations: "disabled", caret: "hide" });
    expect(
      await indicatorContrast(page, before, after, lines),
      `${path}: ${await label(control)}`,
    ).toBeGreaterThanOrEqual(3);
  }
}

test.describe("focus indicators", () => {
  test.use({ reducedMotion: "reduce" });

  for (const path of [...staticRoutes, notFound]) {
    test(`every control on ${path} shows focus at 3:1`, async ({ page }) => {
      await checkFocusRings(page, path);
    });
  }

  test("every control in a blog post shows focus at 3:1", async ({ page }) => {
    for (const path of await blogPostPaths(page)) await checkFocusRings(page, path);
  });
});

test.describe("focus on a phone", () => {
  test.use({ viewport: { width: 375, height: 812 }, reducedMotion: "reduce" });

  // In document order, as Tab moves, so each control is scrolled up from
  // below, where the launcher sits.
  for (const path of [...staticRoutes, notFound]) {
    test(`no control on ${path} takes focus under Janice's launcher`, async ({ page }) => {
      await page.goto(path);
      await page.waitForLoadState("networkidle");

      for (const control of await controls(page)) {
        await control.focus();
        const covered = await control.evaluate((element) => {
          const box = element.getBoundingClientRect();
          const points = [
            [0.5, 0.5],
            [0.1, 0.1],
            [0.9, 0.1],
            [0.1, 0.9],
            [0.9, 0.9],
          ];
          return points.every(([fx, fy]) => {
            const top = document.elementFromPoint(
              box.x + box.width * fx,
              box.y + box.height * fy,
            );
            return !!top?.closest("[data-chat]") && !element.closest("[data-chat]");
          });
        });
        expect(covered, `${path}: ${await label(control)}`).toBe(false);
      }
    });
  }
});
