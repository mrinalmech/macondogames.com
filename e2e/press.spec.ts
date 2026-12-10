import { readFile } from "node:fs/promises";
import path from "node:path";
import { unzipSync } from "fflate";
import { analyticsEvents, expect, test } from "./fixtures";

test.beforeEach(async ({ page }) => {
  await page.goto("/press");
});

for (const pack of [
  { link: "Download screenshots", filename: "global-steel-screenshots.zip", count: 5 },
  { link: "Download logos", filename: "press-logos.zip", count: 2 },
]) {
  test(`${pack.link} saves a zip of the press files`, async ({ page }) => {
    const [download] = await Promise.all([
      page.waitForEvent("download"),
      page.getByRole("link", { name: pack.link }).click(),
    ]);

    expect(download.suggestedFilename()).toBe(pack.filename);
    const zip = unzipSync(new Uint8Array(await readFile((await download.path())!)));
    const names = Object.keys(zip);
    expect(names).toHaveLength(pack.count);

    for (const name of names) {
      const original = await readFile(path.join("public", "press", name));
      expect(Buffer.from(zip[name]).equals(original), name).toBe(true);
    }
  });
}

// GA4 counts downloads only by a file extension in the address, which the
// zips' addresses lack, so the kit counts its own.
test.describe("with cookies accepted", () => {
  test.use({ consent: "granted" });

  test("the kit's downloads are counted, by file", async ({ page }) => {
    await Promise.all([
      page.waitForEvent("download"),
      page.getByRole("link", { name: "Download screenshots" }).click(),
    ]);
    await Promise.all([
      page.waitForEvent("popup"),
      page.getByRole("link", { name: "Global Steel logo, PNG" }).click(),
    ]);

    expect(await analyticsEvents(page)).toEqual([
      [
        "file_download",
        {
          file_name: "global-steel-screenshots.zip",
          file_extension: "zip",
          link_url: new URL("/press/download/screenshots", page.url()).href,
        },
      ],
      [
        "file_download",
        {
          file_name: "game-logo.png",
          file_extension: "png",
          link_url: new URL("/press/game-logo.png", page.url()).href,
        },
      ],
    ]);
  });
});

test("without consent a download is not counted", async ({ page }) => {
  await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("link", { name: "Download logos" }).click(),
  ]);
  expect(await analyticsEvents(page)).toEqual([]);
});

test("each screenshot links to its full-size file", async ({ page, request }) => {
  const links = page.locator('a[href^="/press/global-steel-"]');
  await expect(links).toHaveCount(5);

  for (const href of await links.evaluateAll((all) => all.map((a) => a.getAttribute("href")!))) {
    const response = await request.get(href);
    expect(response.status(), href).toBe(200);
    expect(response.headers()["content-type"]).toBe("image/png");
  }
});

for (const width of [700, 1024, 1440]) {
  test(`every fact fits the factsheet tube at ${width}px`, async ({ page }) => {
    // The tube's glass has a fixed height and hides what spills past it. Two
    // added facts once pushed the email address out of sight.
    await page.setViewportSize({ width, height: 900 });
    const sheet = page.getByRole("complementary").filter({ hasText: "Factsheet" });
    await expect(sheet.getByText("Email")).toBeAttached();
    const { glass, last } = await sheet.evaluate((aside) => {
      const facts = aside.querySelectorAll("dl > div");
      const screen = aside.querySelector("dl")!.parentElement!.getBoundingClientRect();
      return {
        glass: screen.bottom,
        last: facts[facts.length - 1].getBoundingClientRect().bottom,
      };
    });
    expect(last).toBeLessThanOrEqual(glass);
  });
}
