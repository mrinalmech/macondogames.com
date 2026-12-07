import { expect, test } from "./fixtures";

// Client-side only. The sign-up is never submitted valid, so no address
// reaches Kit. The server action is covered by join-newsletter.test.ts.

// A server action is a POST to the page. Any such request means the browser
// let an address through: it is stopped here, and the test fails after.
let posts: string[] = [];

test.beforeEach(async ({ page }) => {
  posts = [];
  await page.route(
    (url) => url.pathname === "/",
    (route) => {
      if (route.request().method() !== "POST") return route.fallback();
      posts.push(route.request().url());
      return route.abort();
    },
  );

  await page.goto("/");
  await page.getByRole("heading", { name: "Mission briefings" }).scrollIntoViewIfNeeded();
});

test.afterEach(() => {
  expect(posts, "the sign-up sent a request to the server").toEqual([]);
});

test("an empty sign-up asks for an email and keeps focus on the field", async ({ page }) => {
  const email = page.getByRole("textbox", { name: "Email" });

  await page.getByRole("button", { name: "Subscribe" }).click();

  await expect(email).toBeFocused();
  await expect(email).toHaveAccessibleDescription("Enter your email.");
});

test("a bad address is flagged once the visitor leaves the field, and clears when fixed", async ({
  page,
}) => {
  const email = page.getByRole("textbox", { name: "Email" });

  await email.fill("ada@");
  await expect(email).not.toHaveAttribute("aria-invalid");

  await email.press("Tab");
  await expect(email).toHaveAttribute("aria-invalid", "true");
  await expect(email).toHaveAccessibleDescription("That email doesn't look right.");

  await email.fill("ada@example.com");
  await expect(email).not.toHaveAttribute("aria-invalid");
});

test("the bot trap is off screen and out of the tab order", async ({ page }) => {
  const trap = page.locator('[aria-labelledby="newsletter-heading"] input[name="website"]');

  await expect(trap).toHaveAttribute("tabindex", "-1");
  await expect(page.getByRole("textbox", { name: "Website" })).toHaveCount(0);
  expect(await trap.evaluate((input) => input.getBoundingClientRect().right)).toBeLessThanOrEqual(0);
});
