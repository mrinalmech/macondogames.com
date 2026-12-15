import type { Page } from "@playwright/test";
import {
  analyticsEvents,
  chatReply,
  chatStream,
  expect,
  scan,
  stubRecaptcha,
  test,
} from "./fixtures";

// Janice's comms panel, opened and closed from the name plate on her
// portrait monitor. The fixtures answer /api/chat, so no test reaches
// the model. The route itself is covered by src/app/api/chat/route.test.ts.

test.beforeEach(async ({ page }) => {
  await stubRecaptcha(page);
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

// On an iPhone the page behind the open chat scrolled under it, and a
// visitor came back to a different place than they left.
test("the page behind the open chat holds its place, and is there after", async ({ page }) => {
  await page.evaluate(() => window.scrollTo(0, 400));
  const top = await page.evaluate(() => window.scrollY);
  expect(top).toBeGreaterThan(0);

  await page.getByRole("button", { name: "Talk to Janice" }).click();
  await expect(page.locator("#chat-panel")).toBeVisible();
  await page.mouse.wheel(0, 600);
  await page.evaluate(() => window.scrollTo(0, 0));
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(top);
  // The header is sticky, and stays at the top of the held page.
  expect((await page.locator("header").boundingBox())?.y).toBe(0);

  await page.keyboard.press("Escape");
  await expect(page.locator("#chat-panel")).toBeHidden();
  expect(await page.evaluate(() => window.scrollY)).toBe(top);
});

// No test browser raises a keyboard, so the visible part of the screen
// (window.visualViewport) is faked, and the tests report it changing.
async function fakeVisualViewport(page: Page, width: number, height: number) {
  await page.addInitScript(
    ({ width, height }) => {
      const viewport = Object.assign(new EventTarget(), {
        offsetLeft: 0,
        offsetTop: 0,
        pageLeft: 0,
        pageTop: 0,
        width,
        height,
        scale: 1,
      });
      Object.defineProperty(window, "visualViewport", { configurable: true, get: () => viewport });
      Object.defineProperty(window, "fakeViewport", { value: viewport });
    },
    { width, height },
  );
}

async function reportViewport(page: Page, { top, height }: { top: number; height: number }) {
  await page.evaluate(
    ({ top, height }) => {
      const viewport = (window as unknown as { fakeViewport: EventTarget & Record<string, number> })
        .fakeViewport;
      Object.assign(viewport, { offsetTop: top, pageTop: top, height });
      viewport.dispatchEvent(new Event("scroll"));
      viewport.dispatchEvent(new Event("resize"));
    },
    { top, height },
  );
}

async function panelHeight(page: Page) {
  return (await page.locator("#chat-panel").boundingBox())!.height;
}

// The keyboard on an iPhone covered the bottom of the screen, and the panel,
// sized to the whole screen, went up under the top of it: Janice, her
// greeting, and the Close button went out of sight. The visible part of the
// screen is faked here, since no test browser raises a keyboard.
test("the open panel fits the part of the screen the keyboard leaves", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await fakeVisualViewport(page, 390, 844);
  await page.goto("/contact");
  await page.getByRole("button", { name: "Talk to Janice" }).click();
  await expect(page.locator("#chat-panel [data-frame]")).not.toHaveAttribute("data-pending");

  const keyboard = { top: 120, height: 420 };
  await reportViewport(page, keyboard);

  const bottom = keyboard.top + keyboard.height;
  const close = page.getByRole("button", { name: "Close chat" });
  const greeting = page.getByRole("list", { name: "Conversation" }).getByRole("listitem").first();
  const field = page.getByRole("textbox", { name: "Message Janice" });
  await expect(async () => {
    const panel = (await page.locator("#chat-panel").boundingBox())!;
    expect(panel.y).toBeCloseTo(keyboard.top, 0);
    expect(panel.y + panel.height).toBeCloseTo(bottom, 0);
    for (const control of [close, greeting, field]) {
      const box = (await control.boundingBox())!;
      expect(box.y).toBeGreaterThanOrEqual(keyboard.top);
      expect(box.y + box.height).toBeLessThanOrEqual(bottom);
    }
  }).toPass();
});

test.describe("on a touch screen", () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } });
  // Firefox has no mobile emulation.
  test.skip(({ browserName }) => browserName === "firefox");

  // Focusing the field raised the keyboard over Janice's greeting and the
  // suggested questions the moment the panel opened.
  test("opening the chat leaves the keyboard down until the field is tapped", async ({
    page,
  }) => {
    await page.getByRole("button", { name: "Talk to Janice" }).tap();
    const log = page.getByRole("list", { name: "Conversation" });
    await expect(log).toBeFocused();

    await page
      .getByRole("list", { name: "Suggested questions" })
      .getByRole("button", { name: "Where's the press kit?" })
      .tap();
    await expect(log).toContainText(chatReply);
    await expect(log).toBeFocused();

    const field = page.getByRole("textbox", { name: "Message Janice" });
    await field.tap();
    await expect(field).toBeFocused();
  });

  // Safari reports the keyboard only once it is up, and slid the whole view
  // to the field meanwhile; it reports the keyboard gone only once it is
  // down, and the page showed under the short panel until then. The panel
  // now moves ahead of the keyboard both ways.
  test("the panel shrinks when the field takes focus, and grows when it lets go", async ({
    page,
  }) => {
    const full = 844;
    await fakeVisualViewport(page, 390, full);
    await page.goto("/contact");
    await page.getByRole("button", { name: "Talk to Janice" }).tap();
    await expect(page.locator("#chat-panel [data-frame]")).not.toHaveAttribute("data-pending");
    expect(await panelHeight(page)).toBeCloseTo(full, 0);

    // Before any keyboard is reported, the panel makes room for one.
    const field = page.getByRole("textbox", { name: "Message Janice" });
    await field.tap();
    await expect.poll(() => panelHeight(page)).toBeLessThan(full - 300);

    // Safari reports it, and the panel takes the real height, which the next
    // open expects.
    const keyboard = 380;
    await reportViewport(page, { top: 0, height: full - keyboard });
    await expect.poll(() => panelHeight(page)).toBeCloseTo(full - keyboard, 0);
    expect(
      await page.evaluate(() => Object.values(JSON.parse(localStorage["chat-keyboard"]))),
    ).toEqual([keyboard]);

    // The field lets go, and the panel grows back while Safari still
    // reports the keyboard on its way down.
    await field.evaluate((node) => node.blur());
    await expect.poll(() => panelHeight(page)).toBeCloseTo(full, 0);

    // The next time, it shrinks straight to the height it saw.
    await reportViewport(page, { top: 0, height: full });
    await field.tap();
    await expect.poll(() => panelHeight(page)).toBeCloseTo(full - keyboard, 0);
  });

  // Safari slides the whole view to a field the keyboard will cover, and
  // decides as focus lands. Shrinking on focus was too late: the panel was
  // still easing, the field still low, and the view lurched anyway. So it
  // shrinks as the finger comes down, and the finger is held here, through
  // Chromium's own touch input, to see what happens before it lifts.
  async function touch(page: Page) {
    const cdp = await page.context().newCDPSession(page);
    const point = (x: number, y: number) => [{ x, y }];
    return {
      down: (x: number, y: number) =>
        cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: point(x, y) }),
      move: (x: number, y: number) =>
        cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: point(x, y) }),
      up: () => cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] }),
    };
  }

  async function openOnPhone(page: Page) {
    await fakeVisualViewport(page, 390, 844);
    await page.goto("/contact");
    await page.getByRole("button", { name: "Talk to Janice" }).tap();
    await expect(page.locator("#chat-panel [data-frame]")).not.toHaveAttribute("data-pending");
    const field = page.getByRole("textbox", { name: "Message Janice" });
    const box = (await field.boundingBox())!;
    return { field, x: box.x + box.width / 2, y: box.y + box.height / 2 };
  }

  // The shrink moved the field out from under the finger, so the tap
  // landed on the scrim as it lifted, and closed the chat on an iPhone.
  test("a tap on the field shrinks the panel before it lifts, and focuses the field", async ({
    page,
  }) => {
    const full = 844;
    const { field, x, y } = await openOnPhone(page);
    const finger = await touch(page);

    await finger.down(x, y);
    await expect.poll(() => panelHeight(page)).toBeLessThan(full - 300);
    await expect(field).not.toBeFocused();
    // Where the keyboard is coming, the page does not show through.
    expect(
      await page
        .locator("#chat-panel")
        .evaluate((panel) => getComputedStyle(panel, "::after").visibility),
    ).toBe("visible");
    // The finger lifts where the field was, over the scrim now.
    await finger.up();

    await expect(field).toBeFocused();
    await expect(page.getByRole("dialog", { name: "Janice Summers" })).toBeAttached();
    await expect(page.locator("#chat-panel")).toBeVisible();

    // Letting go, the panel grows back, and the fill below it goes once it
    // has.
    await field.blur();
    await expect.poll(() => panelHeight(page)).toBeCloseTo(full, 0);
    await expect
      .poll(() =>
        page
          .locator("#chat-panel")
          .evaluate((panel) => getComputedStyle(panel, "::after").visibility),
      )
      .toBe("hidden");
  });

  test("a touch that scrolls from the field leaves it be, and the panel grows back", async ({
    page,
  }) => {
    const full = 844;
    const { field, x, y } = await openOnPhone(page);
    const finger = await touch(page);

    await finger.down(x, y);
    await expect.poll(() => panelHeight(page)).toBeLessThan(full - 300);
    await finger.move(x, y - 60);
    await finger.up();

    await expect(field).not.toBeFocused();
    await expect(page.locator("#chat-panel")).toBeVisible();
    await expect.poll(() => panelHeight(page), { timeout: 3000 }).toBeCloseTo(full, 0);
  });

  // A tablet with a hardware keyboard raises none on the screen.
  test("with no keyboard on the screen, the panel grows back", async ({ page }) => {
    const full = 844;
    await fakeVisualViewport(page, 390, full);
    await page.goto("/contact");
    await page.getByRole("button", { name: "Talk to Janice" }).tap();
    await expect(page.locator("#chat-panel [data-frame]")).not.toHaveAttribute("data-pending");

    const field = page.getByRole("textbox", { name: "Message Janice" });
    await field.tap();
    await expect.poll(() => panelHeight(page)).toBeLessThan(full - 300);
    await expect.poll(() => panelHeight(page), { timeout: 3000 }).toBeCloseTo(full, 0);
    await expect(field).toBeFocused();
  });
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
