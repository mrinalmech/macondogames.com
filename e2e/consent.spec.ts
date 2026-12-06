import { expect, test } from "./fixtures";

// Nothing from Google loads until the visitor accepts, and withdrawing is as
// easy as giving consent.
test.use({ consent: "unset" });

const banner = (page: import("@playwright/test").Page) =>
  page.getByRole("region", { name: "Cookies" });

async function consentCookie(page: import("@playwright/test").Page) {
  const cookies = await page.context().cookies();
  return cookies.find((cookie) => cookie.name === "consent")?.value;
}

function tagLoads(requests: string[]) {
  return requests.filter((url) => url.includes("/gtag/js")).length;
}

// The banner paints with the page, not after the scripts. A late banner
// became the largest paint on short pages and pushed LCP back by seconds.
test("the banner is in the first paint, before hydration", async ({ page, context }) => {
  // Without the app's scripts nothing hydrates, so only the server's markup
  // and the inline head scripts decide what shows.
  await page.route("**/_next/static/chunks/*.js", (route) => route.abort());
  await page.goto("/privacy");
  await expect(banner(page)).toBeVisible();

  await context.addCookies([{ name: "consent", value: "denied", url: page.url() }]);
  await page.reload();
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(banner(page)).toBeHidden();
});

test("a first visit asks, and loads nothing from Google before an answer", async ({
  page,
  analyticsRequests,
}) => {
  await page.goto("/");
  await expect(banner(page)).toBeVisible();
  // The page stays usable while the banner is up.
  await page.getByRole("link", { name: "Press" }).first().click();
  await expect(page).toHaveURL(/\/press$/);
  await expect(banner(page)).toBeVisible();
  expect(analyticsRequests).toEqual([]);
});

test("accepting loads the tag, and the answer survives a reload", async ({
  page,
  analyticsRequests,
}) => {
  await page.goto("/press");
  await banner(page).getByRole("button", { name: "Accept" }).click();

  await expect(banner(page)).toBeHidden();
  await expect.poll(() => tagLoads(analyticsRequests)).toBe(1);
  expect(await consentCookie(page)).toBe("granted");

  await page.reload();
  await expect.poll(() => tagLoads(analyticsRequests)).toBe(2);
  await expect(banner(page)).toBeHidden();
});

test("rejecting never loads the tag", async ({ page, analyticsRequests }) => {
  await page.goto("/press");
  await banner(page).getByRole("button", { name: "Reject" }).click();

  await expect(banner(page)).toBeHidden();
  expect(await consentCookie(page)).toBe("denied");

  await page.reload();
  await page.getByRole("link", { name: "Blog" }).first().click();
  await expect(page).toHaveURL(/\/blog$/);
  await expect(banner(page)).toBeHidden();
  expect(analyticsRequests).toEqual([]);
});

test("Cookie settings reopens the banner and lets the visitor withdraw", async ({ page }) => {
  await page.goto("/privacy");
  await banner(page).getByRole("button", { name: "Accept" }).click();
  await expect(banner(page)).toBeHidden();

  // GA's own cookies, as the real tag would set them.
  await page.context().addCookies([
    { name: "_ga", value: "GA1.1.1.1", url: page.url() },
    { name: "_ga_E2ETEST000", value: "GS1.1.1", url: page.url() },
  ]);

  await page.getByRole("button", { name: "Cookie settings" }).click();
  await expect(banner(page)).toBeVisible();
  // A keyboard visitor lands on the choice.
  await expect(banner(page)).toBeFocused();

  await banner(page).getByRole("button", { name: "Reject" }).click();
  await expect(banner(page)).toBeHidden();
  expect(await consentCookie(page)).toBe("denied");

  // Withdrawing deletes the cookies Analytics already set.
  const names = (await page.context().cookies()).map((cookie) => cookie.name);
  expect(names).not.toContain("_ga");
  expect(names).not.toContain("_ga_E2ETEST000");
});
