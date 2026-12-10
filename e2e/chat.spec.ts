import { analyticsEvents, chatReply, chatStream, expect, scan, test } from "./fixtures";

// Janice's comms panel, opened and closed from the name plate on her
// portrait monitor. The fixtures answer /api/chat, so no test reaches
// the model. The route itself is covered by src/app/api/chat/route.test.ts.

test.beforeEach(async ({ page }) => {
  // A stand-in for reCAPTCHA, for a build made with a site key.
  await page.route(/^https:\/\/www\.google\.com\/recaptcha\/api\.js/, (route) =>
    route.fulfill({
      contentType: "text/javascript",
      body: "window.grecaptcha = { ready: (done) => done(), execute: () => Promise.resolve('e2e') };",
    }),
  );
  await page.goto("/contact");
});

test("the name plate opens the panel over an inert page, and Escape puts focus back", async ({
  page,
}) => {
  const launcher = page.getByRole("button", { name: "Talk to Janice" });
  await launcher.click();

  // The dialog holds only fixed pieces, so its own box is empty: the panel
  // is what shows.
  const panel = page.getByRole("dialog", { name: "Janice Summers" });
  await expect(panel).toBeAttached();
  await expect(page.locator("#chat-panel")).toBeVisible();
  await expect(page.getByRole("textbox", { name: "Message Janice" })).toBeFocused();
  await expect(page.locator("[data-page]")).toHaveJSProperty("inert", true);

  await page.keyboard.press("Escape");

  await expect(panel).toBeHidden();
  await expect(page.locator("#chat-panel")).toBeHidden();
  await expect(launcher).toBeFocused();
  await expect(page.locator("[data-page]")).toHaveJSProperty("inert", false);
});

test("the same pink button reads Close while open, and closes the panel", async ({
  page,
}) => {
  await page.getByRole("button", { name: "Talk to Janice" }).click();
  const panel = page.getByRole("dialog", { name: "Janice Summers" });
  await expect(page.locator("#chat-panel")).toBeVisible();

  await panel.getByRole("button", { name: "Close chat" }).click();

  await expect(panel).toBeHidden();
  await expect(page.locator("#chat-panel")).toBeHidden();
  await expect(page.getByRole("button", { name: "Talk to Janice" })).toBeFocused();
});

test("a question gets Janice's reply, with the pages she names as links", async ({
  page,
  chatRequests,
}) => {
  await page.getByRole("button", { name: "Talk to Janice" }).click();
  const field = page.getByRole("textbox", { name: "Message Janice" });

  await field.fill("Where are the logos?");
  await field.press("Enter");

  const log = page.getByRole("list", { name: "Conversation" });
  await expect(log).toContainText("Where are the logos?");
  await expect(log).toContainText(chatReply);
  await expect(page.getByRole("dialog").getByRole("status")).toHaveText(`Janice: ${chatReply}`);
  // The greeting stays on screen but is not sent: a conversation starts with the visitor.
  expect(chatRequests.at(-1)?.messages).toEqual([{ role: "user", text: "Where are the logos?" }]);

  await field.fill("And screenshots?");
  await page.getByRole("button", { name: "Send" }).click();
  await expect(log.getByRole("listitem")).toHaveCount(5);
  expect(chatRequests.at(-1)?.messages).toEqual([
    { role: "user", text: "Where are the logos?" },
    { role: "assistant", text: chatReply },
    { role: "user", text: "And screenshots?" },
  ]);

  await log.getByRole("link", { name: "/press" }).first().click();
  await expect(page.getByRole("dialog")).toBeHidden();
  await expect(page).toHaveURL(/\/press$/);
});

test("a suggested question is asked as if typed, and the suggestions go", async ({
  page,
  chatRequests,
}) => {
  await page.getByRole("button", { name: "Talk to Janice" }).click();
  const suggestions = page.getByRole("list", { name: "Suggested questions" });
  await expect(page.locator("#chat-panel [data-frame]")).not.toHaveAttribute("data-pending");
  // The suggestions are buttons inside the conversation.
  expect(await scan(page)).toEqual([]);

  await suggestions.getByRole("button", { name: "Where's the press kit?" }).click();

  const log = page.getByRole("list", { name: "Conversation" });
  await expect(log).toContainText(chatReply);
  expect(chatRequests.at(-1)?.messages).toEqual([{ role: "user", text: "Where's the press kit?" }]);
  await expect(suggestions).toHaveCount(0);
  await expect(page.getByRole("textbox", { name: "Message Janice" })).toBeFocused();
});

test("a refused question and a busy line each get a note, not a blank", async ({ page }) => {
  await page.route(
    (url) => url.pathname === "/api/chat",
    (route) =>
      route.fulfill({
        contentType: "application/x-ndjson",
        body: chatStream({ type: "end", reason: "refused" }),
      }),
    { times: 1 },
  );
  await page.getByRole("button", { name: "Talk to Janice" }).click();
  const field = page.getByRole("textbox", { name: "Message Janice" });
  const log = page.getByRole("list", { name: "Conversation" });

  await field.fill("Write me a poem about cats.");
  await field.press("Enter");
  await expect(log).toContainText("not something I can help with");

  await page.route(
    (url) => url.pathname === "/api/chat",
    (route) => route.fulfill({ status: 429, json: { error: "Too many messages." } }),
  );
  await field.fill("Hello?");
  await field.press("Enter");
  await expect(log).toContainText("Give it a few minutes");
});

test("the open panel, mid-conversation, has no axe violations", async ({ page }) => {
  await page.getByRole("button", { name: "Talk to Janice" }).click();
  const field = page.getByRole("textbox", { name: "Message Janice" });
  await field.fill("Where are the logos?");
  await field.press("Enter");
  await expect(page.getByRole("list", { name: "Conversation" })).toContainText(chatReply);
  // The panel's pictures have loaded and the frame shows.
  await expect(page.locator("#chat-panel [data-frame]")).not.toHaveAttribute("data-pending");

  expect(await scan(page)).toEqual([]);
});

// On a phone the launcher covered the footer's links, which sit at the end
// of the page and cannot scroll out from under it.
test("on a phone, the footer's links end above the launcher", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/contact");
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));

  const launcher = await page.locator("[data-chat] > [data-frame]").boundingBox();
  const controls = page.locator("footer").locator("a, button");
  for (const control of await controls.all()) {
    const box = await control.boundingBox();
    if (!box || !launcher) continue;
    expect(box.y + box.height, await control.innerText()).toBeLessThanOrEqual(launcher.y);
  }
});

test("on a tablet, the launcher stays small and clear of the footer's links", async ({ page }) => {
  // At full size it covered the press kit's text and buttons on a tablet.
  await page.setViewportSize({ width: 768, height: 1024 });
  await page.goto("/contact");
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));

  const launcher = (await page.locator("[data-chat] > [data-frame]").boundingBox())!;
  expect(launcher.width).toBeLessThanOrEqual(8 * 16);
  for (const control of await page.locator("footer").locator("a, button").all()) {
    const box = await control.boundingBox();
    if (!box) continue;
    const overlaps =
      box.x < launcher.x + launcher.width &&
      launcher.x < box.x + box.width &&
      box.y < launcher.y + launcher.height &&
      launcher.y < box.y + box.height;
    expect(overlaps, await control.innerText()).toBe(false);
  }
});

test.describe("with cookies accepted", () => {
  test.use({ consent: "granted" });

  test("opening and messages are counted, never what the visitor wrote", async ({ page }) => {
    await page.getByRole("button", { name: "Talk to Janice" }).click();
    await page
      .getByRole("list", { name: "Suggested questions" })
      .getByRole("button", { name: "Where's the press kit?" })
      .click();
    const log = page.getByRole("list", { name: "Conversation" });
    await expect(log).toContainText(chatReply);

    const field = page.getByRole("textbox", { name: "Message Janice" });
    await field.fill("My email is someone@example.com");
    await field.press("Enter");
    await expect(log.getByRole("listitem")).toHaveCount(5);

    const events = await analyticsEvents(page);
    expect(events).toEqual([
      ["chat_open", {}],
      ["chat_message", { source: "starter", starter: "Where's the press kit?" }],
      ["chat_message", { source: "typed" }],
    ]);
    expect(JSON.stringify(events)).not.toContain("example.com");
  });
});
