import type { Page } from "@playwright/test";
import { expect, test } from "./fixtures";

// See "Reveals" and "Image loading" in AGENTS.md: a fade plays only on a
// genuine first arrival, and a frame shows whole or not at all.

function afterHero(page: Page) {
  return page.locator("[data-hero] ~ *").first();
}

const opacity = (page: Page) =>
  afterHero(page).evaluate((element) => getComputedStyle(element).opacity);

// Janice's portrait monitor, which waits for the opening as the grid does.
const janice = (page: Page) => page.locator("[data-chat] [data-frame]");
const janiceOpacity = (page: Page) =>
  janice(page).evaluate((element) => getComputedStyle(element).opacity);
// The opening holds her hidden. Her pictures loading slowly is another
// matter: frame-reveal.ts fades any slow frame, so opacity alone can't say
// whether she was held.
const janiceHeld = (page: Page) =>
  janice(page).evaluate((element) => getComputedStyle(element).visibility === "hidden");

async function scrollPastHero(page: Page) {
  await expect(page.locator("[data-hero]")).toHaveAttribute("data-intro", "play");
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  await expect
    .poll(() =>
      page.locator("[data-hero]").evaluate((hero) => hero.getBoundingClientRect().bottom),
    )
    .toBeLessThan(0);
}

test.describe("home page arrival", () => {
  // Waiting for hydration put the whole bundle in front of the home page's
  // largest paint. With the app's scripts blocked nothing hydrates, so only
  // the inline opening script can start the scene.
  test("the opening starts before the page hydrates", async ({ page }) => {
    await page.route("**/_next/static/chunks/*.js", (route) => route.abort());
    await page.goto("/");

    await expect(page.locator("[data-hero]")).toHaveAttribute("data-intro", "scene");
    // Janice waits for the opening from the first paint, before any script.
    expect(await janiceOpacity(page)).toBe("0");
  });

  // The hold sat in front of the home page's largest paint on a throttled
  // phone. A phone waits a third as long for a slow first frame.
  test("a phone stops holding for a slow first frame sooner", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.route(/\/_next\/image\?url=%2F_next%2Fstatic%2Fmedia%2Fmonitor/, () => {});
    await page.addInitScript(() => {
      document.addEventListener("DOMContentLoaded", () => {
        const hero = document.querySelector("[data-hero]")!;
        const parsed = performance.now();
        new MutationObserver(() => {
          if (hero.getAttribute("data-intro") !== "hold") {
            (window as unknown as { held: number }).held ??= performance.now() - parsed;
          }
        }).observe(hero, { attributes: true, attributeFilter: ["data-intro"] });
      });
    });

    await page.goto("/", { waitUntil: "domcontentloaded" });

    await expect(page.locator("[data-hero]")).not.toHaveAttribute("data-intro", "hold");
    expect(await page.evaluate(() => (window as unknown as { held: number }).held)).toBeLessThan(700);
  });

  test("a fresh visit holds the page for the hero's opening, then shows it", async ({ page }) => {
    await page.goto("/");

    await expect(page.locator("html")).not.toHaveAttribute("data-midway");
    await expect(page.locator("[data-hero]")).toHaveAttribute("data-intro", "play");
    await expect.poll(() => opacity(page)).toBe("1");
    await expect.poll(() => janiceOpacity(page)).toBe("1");
  });

  test("a reload below the hero paints everything at once", async ({ page }) => {
    await page.goto("/");
    await scrollPastHero(page);

    await page.reload({ waitUntil: "domcontentloaded" });

    await expect(page.locator("html")).toHaveAttribute("data-midway", "");
    // Visible from the first check, not after a fade.
    expect(await opacity(page)).toBe("1");
    expect(await janiceHeld(page)).toBe(false);
  });

  test("coming to home from another page, Janice is already there", async ({ page }) => {
    await page.goto("/press");
    await expect.poll(() => janiceOpacity(page)).toBe("1");

    await page.getByRole("banner").getByRole("link").first().click();

    await expect(page.locator("[data-hero]")).toBeVisible();
    // The hero plays its opening again, but the portrait does not wait for it.
    expect(await janiceHeld(page)).toBe(false);
  });

  test("coming back to the page below the hero paints everything at once", async ({ page }) => {
    await page.goto("/");
    await scrollPastHero(page);
    await page.goto("/press");

    await page.goBack({ waitUntil: "domcontentloaded" });

    await expect(page.locator("html")).toHaveAttribute("data-midway", "");
    expect(await opacity(page)).toBe("1");
  });

  test("a reload with the hero in view plays the opening again", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator("[data-hero]")).toHaveAttribute("data-intro", "play");

    await page.reload();

    await expect(page.locator("html")).not.toHaveAttribute("data-midway");
  });
});

test.describe("reduced motion", () => {
  test.use({ reducedMotion: "reduce" });

  test("the hero shows its finished state with nothing moving", async ({ page }) => {
    await page.goto("/");
    const hero = page.locator("[data-hero]");

    // The opening skips straight to its last still state and never loops.
    await expect(hero).toHaveAttribute("data-intro", "copy");
    await expect.poll(() => opacity(page)).toBe("1");

    // Anything still running on the clock is motion. The header's fill runs
    // on a scroll timeline, so it moves only when the visitor scrolls.
    await expect
      .poll(() =>
        page.evaluate(() =>
          document
            .getAnimations()
            .filter(
              (animation) =>
                animation.playState === "running" && animation.timeline instanceof DocumentTimeline,
            )
            .map((animation) =>
              animation instanceof CSSAnimation
                ? animation.animationName
                : `transition ${(animation as CSSTransition).transitionProperty}`,
            ),
        ),
      )
      .toEqual([]);
  });

  // The check above waits for motion to end, so a fade that finishes passes
  // it. Each fade that starts on the arrival is recorded here instead.
  test("nothing fades in on arrival", async ({ page }) => {
    await page.addInitScript(() => {
      const fades: string[] = [];
      (window as unknown as { __fades: string[] }).__fades = fades;
      document.addEventListener("transitionrun", (event) => {
        if (event.propertyName !== "opacity") return;
        const target = event.target as Element;
        fades.push(`${target.tagName.toLowerCase()}.${[...target.classList].join(".")}`);
      });
    });
    await page.goto("/");
    await expect(page.locator("[data-hero]")).toHaveAttribute("data-intro", "copy");
    await expect.poll(() => janiceOpacity(page)).toBe("1");

    expect(await page.evaluate(() => (window as unknown as { __fades: string[] }).__fades)).toEqual(
      [],
    );
  });
});

test.describe("image frames", () => {
  test("a frame holds its pieces back until every one has loaded", async ({ page }) => {
    let release!: () => void;
    const released = new Promise<void>((resolve) => (release = resolve));
    await page.route("**/_next/image?*", async (route) => {
      await released;
      await route.fallback();
    });

    await page.goto("/press", { waitUntil: "domcontentloaded" });
    // The first press screenshot: a shot and the monitor bezel around it.
    const frame = page.locator('[data-frame]:has(img[src*="/_next/image"])').first();
    await frame.scrollIntoViewIfNeeded();

    await expect(frame).toHaveAttribute("data-pending", "");
    expect(await frame.evaluate((el) => getComputedStyle(el).opacity)).toBe("0");
    // Held long enough to count as slow, so it will fade in.
    await expect(frame).toHaveAttribute("data-slow", "");

    release();

    await expect(frame).not.toHaveAttribute("data-pending");
    await expect.poll(() => frame.evaluate((el) => getComputedStyle(el).opacity)).toBe("1");
  });

  // A visitor saw a post's text, and the home page's screenshot, before the
  // monitor around them. Everything in a container waits for the container.
  for (const { path, what, frame: selector } of [
    { path: "/blog", what: "a post's excerpt", frame: "[data-frame]:has(p)" },
    { path: "/", what: "the hero's screenshot", frame: "[data-hero] [data-frame]" },
  ]) {
    test(`${what} waits for the monitor around it`, async ({ page }) => {
      let release!: () => void;
      const released = new Promise<void>((resolve) => (release = resolve));
      // Hold back the bezels and plates. The pictures inside them still load.
      await page.route(/\/_next\/image\?url=%2F_next%2Fstatic%2Fmedia%2F(monitor|housing)/, async (route) => {
        await released;
        await route.fallback();
      });

      await page.goto(path, { waitUntil: "domcontentloaded" });
      const frame = page.locator(selector).first();
      await expect(frame).toHaveAttribute("data-pending", "");
      expect(await frame.evaluate((el) => getComputedStyle(el).opacity)).toBe("0");

      release();

      await expect(frame).not.toHaveAttribute("data-pending");
      await expect.poll(() => frame.evaluate((el) => getComputedStyle(el).opacity)).toBe("1");
    });
  }

  test("a piece that fails to load does not hold its frame forever", async ({ page }) => {
    await page.route("**/_next/image?*", (route) => route.abort());

    await page.goto("/press");

    // Lazy pictures start loading only near the viewport, so walk the page.
    const frames = page.locator('[data-frame]:has(img[src*="/_next/image"]), [data-frame]:has(img[loading="lazy"])');
    expect(await frames.count()).toBeGreaterThan(0);
    for (const frame of await frames.all()) {
      await frame.scrollIntoViewIfNeeded();
      await expect(frame).not.toHaveAttribute("data-pending");
    }
  });
});

// The hero's bezel is 3406px wide, and a narrow window shows only its middle.
// A phone downloaded the whole file, and the opening screenshot waited for it.
test.describe("the hero bezel", () => {
  for (const { width, file, other } of [
    { width: 390, file: "monitor-narrow", other: "monitor." },
    { width: 1440, file: "monitor.", other: "monitor-narrow" },
  ]) {
    test(`at ${width}px loads only ${file.replace(/\.$/, "")}`, async ({ page }) => {
      const bezels: string[] = [];
      page.on("request", (request) => {
        const url = decodeURIComponent(request.url());
        // The blog cards on the page have a monitor.png of their own.
        if (/media\/monitor(-narrow)?\.[^.&]+\.webp/.test(url)) bezels.push(url);
      });
      await page.setViewportSize({ width, height: 900 });
      await page.goto("/");

      const bezel = page.locator("[data-bezel]");
      await expect.poll(() => bezel.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0)).toBe(true);
      expect(decodeURIComponent(await bezel.evaluate((img: HTMLImageElement) => img.currentSrc))).toContain(file);
      expect(bezels.filter((url) => url.includes(other))).toEqual([]);

      // The narrow copy is only the frame's middle, centered in the full
      // frame's box, and it still reaches both edges of the window.
      const covered = await bezel.evaluate((img) => {
        const box = img.getBoundingClientRect();
        const scale = box.width / 3406;
        return box.left + 1133 * scale <= 0 && box.left + 2273 * scale >= document.documentElement.clientWidth;
      });
      if (file === "monitor-narrow") {
        expect(covered).toBe(true);
        // A phone gets a file sized to that middle, not the 3840px copy.
        expect(await bezel.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeLessThanOrEqual(1200);
      }

      // The opening also waits for the wall shade, hand-encoded as AVIF at a
      // fifth of what the optimizer made of it.
      const shade = page.locator("[data-hero] picture img:not([data-bezel])");
      await expect.poll(() => shade.evaluate((img: HTMLImageElement) => img.currentSrc)).toMatch(/wallshade\.[^/]+\.avif$/);
    });
  }
});

// The wordmark and its shine frames were sized for 525px everywhere, so a
// phone that shows them at about 250px downloaded the 1080px file.
test.describe("the hero wordmark on a phone", () => {
  test.use({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });

  test("loads a file sized to the width it is shown", async ({ page }) => {
    await page.goto("/");
    const logo = page.locator("[data-wordmark]");
    await expect.poll(() => logo.evaluate((img: HTMLImageElement) => img.currentSrc)).toMatch(/w=\d+/);
    const src = await logo.evaluate((img: HTMLImageElement) => img.currentSrc);
    expect(Number(src.match(/w=(\d+)/)![1])).toBeLessThanOrEqual(640);
  });
});

// Janice's monitor signs on the first time it shows on the page a visit lands
// on: static, then her picture, then the TALK button (chat.module.scss).
const signingOn = (page: Page) =>
  page.evaluate(() =>
    document.getAnimations().some((animation) =>
      String((animation as CSSAnimation).animationName).includes("sign-on"),
    ),
  );

test.describe("Janice's sign-on", () => {
  test("plays on the page a visit lands on, and not after a move", async ({ page }) => {
    await page.goto("/press");
    await expect.poll(() => signingOn(page)).toBe(true);

    await page.getByRole("banner").getByRole("link", { name: "Blog" }).click();

    await expect(page).toHaveURL(/\/blog$/);
    await expect.poll(() => signingOn(page)).toBe(false);
    await expect(page.getByRole("button", { name: "Talk to Janice" })).toBeVisible();
  });

  test.describe("under reduced motion", () => {
    test.use({ reducedMotion: "reduce" });

    test("never plays, and she is there at once", async ({ page }) => {
      await page.goto("/press");
      await expect.poll(() => janiceOpacity(page)).toBe("1");
      expect(await signingOn(page)).toBe(false);
    });
  });
});

// The hero's screen starts switched off and powers on as the wordmark and the
// copy fade in (hero.module.scss). It must never stay off.
const heroPower = (page: Page) =>
  page.locator("[data-power]").evaluate((power) => ({
    shown: getComputedStyle(power).display !== "none",
    open: getComputedStyle(power, "::after").getPropertyValue("--power-open"),
  }));

// When the screen's power-on animation last started, on the page's clock.
const powerOnStart = (page: Page) =>
  page.locator("[data-power]").evaluate((power) => {
    const run = power
      .getAnimations({ subtree: true })
      .find((animation) => (animation as CSSAnimation).animationName.endsWith("power-on"));
    return run ? Number(run.startTime) : null;
  });

test.describe("the hero's screen", () => {
  test("powers on with the opening", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator("[data-hero]")).toHaveAttribute("data-intro", "play");
    await expect.poll(async () => (await heroPower(page)).open).toBe("52%");
  });

  test("powers on again each time the home page is shown", async ({ page }) => {
    const banner = page.getByRole("banner");
    await page.goto("/press");

    for (const away of ["Blog", null]) {
      const clicked = await page.evaluate(() => performance.now());
      await banner.getByRole("link").first().click();
      await expect(page.locator("[data-hero]")).toBeVisible();
      expect((await heroPower(page)).shown).toBe(true);
      await expect.poll(() => powerOnStart(page)).toBeGreaterThan(clicked);
      await expect.poll(async () => (await heroPower(page)).open).toBe("52%");

      if (away) {
        await banner.getByRole("link", { name: away }).click();
        await expect(page).toHaveURL(/\/blog$/);
      }
    }
  });

  test.describe("under reduced motion", () => {
    test.use({ reducedMotion: "reduce" });

    test("is on from the start", async ({ page }) => {
      await page.goto("/");
      expect((await heroPower(page)).shown).toBe(false);
    });
  });
});
