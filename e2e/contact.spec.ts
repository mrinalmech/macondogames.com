import { actionReturns, expect, scan, stubRecaptcha, test } from "./fixtures";

// Client-side only. No message reaches the server: a valid send is answered
// in the browser, to check what follows it. The server action is covered by
// send-message.test.ts.

// A server action is a POST to the page. Any such request means the browser
// let a message through: it is stopped here, and the test fails after. A test
// that answers the send itself (actionReturns) takes the request first.
let posts: string[] = [];

test.beforeEach(async ({ page }) => {
  posts = [];
  await page.route("**/contact", (route) => {
    if (route.request().method() !== "POST") return route.fallback();
    posts.push(route.request().url());
    return route.abort();
  });

  await page.goto("/contact");
});

test.afterEach(() => {
  expect(posts, "the form sent a request to the server").toEqual([]);
});

test("an empty submit shows every error and focuses the first field", async ({ page }) => {
  await page.getByRole("button", { name: "Transmit" }).click();

  await expect(page.getByText("Enter your name.")).toBeVisible();
  await expect(page.getByText("Enter your email so we can reply.")).toBeVisible();
  await expect(page.getByText("Pick a topic.")).toBeVisible();
  await expect(page.getByText("Write a message.")).toBeVisible();
  await expect(page.getByLabel("Name")).toBeFocused();
});

test("focus goes to the first field that is still wrong", async ({ page }) => {
  await page.getByLabel("Name").fill("Ada Lovelace");
  await page.getByLabel("Email").fill("ada@example.com");
  await page.getByRole("radio", { name: "Press" }).check();
  await page.getByLabel("Message").fill("Too short");

  await page.getByRole("button", { name: "Transmit" }).click();

  await expect(page.getByLabel("Message")).toBeFocused();
  await expect(page.getByText("Write at least 20 characters.")).toBeVisible();
});

test("a field shows its error once the visitor leaves it, and clears when fixed", async ({
  page,
}) => {
  const email = page.getByLabel("Email");

  await email.fill("ada@");
  // Nothing is flagged while the visitor is still typing.
  await expect(email).not.toHaveAttribute("aria-invalid");

  await email.press("Tab");
  await expect(email).toHaveAttribute("aria-invalid", "true");
  // The message is tied to the field, so a screen reader reads it with it.
  await expect(email).toHaveAccessibleDescription("That email doesn't look right.");

  await email.fill("ada@example.com");
  await expect(email).not.toHaveAttribute("aria-invalid");
  await expect(page.getByText("That email doesn't look right.")).toBeHidden();
});

test("the topic group is flagged when focus leaves it without a choice", async ({ page }) => {
  await page.getByRole("radio", { name: "Press" }).focus();
  await expect(page.getByText("Pick a topic.")).toBeHidden();

  await page.getByLabel("Message").focus();
  await expect(page.getByText("Pick a topic.")).toBeVisible();

  await page.getByRole("radio", { name: "Bug or player support" }).check();
  await expect(page.getByText("Pick a topic.")).toBeHidden();
});

test("the counter tracks the trimmed message and flags one over the limit", async ({ page }) => {
  const message = page.getByLabel("Message");

  await message.fill("   Hello there   ");
  await expect(page.getByText("11 / 5000")).toBeVisible();

  await message.fill("x".repeat(5001));
  await message.press("Tab");
  await expect(page.getByText("5001 / 5000")).toBeVisible();
  await expect(page.getByText("Keep it under 5000 characters.")).toBeVisible();
});

test("the bot trap is off screen and out of the tab order", async ({ page }) => {
  const trap = page.locator('input[name="website"]');

  await expect(trap).toHaveAttribute("tabindex", "-1");
  // Hidden from screen readers too, so nobody is invited to fill it.
  await expect(page.getByRole("textbox", { name: "Website" })).toHaveCount(0);
  expect(await trap.evaluate((input) => input.getBoundingClientRect().right)).toBeLessThanOrEqual(0);
});

test("the newsletter box starts unticked and is named for what it does", async ({ page }) => {
  const optIn = page.getByRole("checkbox", { name: /Send me studio news/ });

  await expect(optIn).not.toBeChecked();
  await optIn.focus();
  await page.keyboard.press("Space");
  await expect(optIn).toBeChecked();
});

// Scanned with reduced motion, as site.spec.ts scans: text mid-fade reads
// as low contrast.
test.describe("scanned", () => {
  test.use({ reducedMotion: "reduce" });

  test("the form, showing its errors, has no axe violations", async ({ page }) => {
    await page.getByRole("button", { name: "Transmit" }).click();
    await expect(page.getByText("Write a message.")).toBeVisible();

    expect(await scan(page)).toEqual([]);
  });

  test("the thank-you note takes focus and has no axe violations", async ({ page }) => {
    await stubRecaptcha(page);
    await actionReturns(page, "/contact", { status: "sent", newsletter: "pending" });
    await page.getByLabel("Name").fill("Ada Lovelace");
    await page.getByLabel("Email").fill("ada@example.com");
    await page.getByRole("radio", { name: "Press" }).check();
    await page.getByLabel("Message").fill("A message long enough to send.");
    await page.getByRole("button", { name: "Transmit" }).click();

    const note = page.getByRole("heading", { name: "Transmission received" }).locator("..");
    await expect(note).toBeFocused();
    expect(await scan(page)).toEqual([]);
  });
});
