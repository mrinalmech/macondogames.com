import type { Page } from "@playwright/test";
import { actionReturns, blogPostPaths, expect, scan, stubRecaptcha, test } from "./fixtures";

// Client-side only. No comment reaches the server: a valid send is answered
// in the browser, to check what follows it, and the status of a comment the
// browser posted is answered here too. The server side is covered by
// post-comment.test.ts and the status route's test.

const pendingNote = "Waiting for approval. Only you can see this.";

let path = "";
let posts: string[] = [];

// As in the site's other scans.
test.use({ reducedMotion: "reduce" });

function commentForm(page: Page) {
  return page.getByRole("form", { name: "Leave a comment" });
}

// What the server action answers for a held comment.
function held(postId: string, change: object = {}) {
  return {
    status: "posted",
    comment: {
      id: "comments.11111111-1111-4111-8111-111111111111",
      postId,
      parentId: null,
      name: "Ada Lovelace",
      body: "Love the parallax in the second level.",
      createdAt: "2026-12-14T10:00:00Z",
      approved: false,
      ...change,
    },
  };
}

// Axe crashes Playwright's Firefox on a post page once its comment form has
// been used, however long the page is left to settle. The post, its comment
// form included, is scanned in Firefox by site.spec.ts, so these scans of
// what follows a send run in Chromium alone.
async function scanUnlessFirefox(page: Page, browserName: string) {
  if (browserName === "firefox") return [];
  await page.waitForLoadState("networkidle");
  return scan(page);
}

async function postId(page: Page) {
  return commentForm(page).locator('input[name="postId"]').inputValue();
}

async function fillAndSend(page: Page) {
  const form = commentForm(page);
  await form.getByRole("textbox", { name: "Comment", exact: true }).fill("Love the parallax in the second level.");
  await form.getByRole("textbox", { name: "Name", exact: true }).fill("Ada Lovelace");
  await form.getByRole("textbox", { name: "Email", exact: true }).fill("ada@example.com");
  await form.getByRole("button", { name: "Post comment" }).click();
}

// Answers the status of every comment the browser asks about.
async function statusIs(page: Page, status: "pending" | "approved" | "removed") {
  await page.route(
    (url) => url.pathname === "/api/comments/status",
    (route) => {
      const ids = new URL(route.request().url()).searchParams.get("ids")?.split(",") ?? [];
      return route.fulfill({
        json: { statuses: Object.fromEntries(ids.map((id) => [id, status])) },
      });
    },
  );
}

test.beforeEach(async ({ page }) => {
  // Any post will do: the live dataset decides which there are.
  [path] = await blogPostPaths(page);
  posts = [];
  await page.route(`**${path}`, (route) => {
    if (route.request().method() !== "POST") return route.fallback();
    posts.push(route.request().url());
    return route.abort();
  });
  await stubRecaptcha(page);
  await page.goto(path);
  test.skip((await commentForm(page).count()) === 0, "This post takes no comments.");
  // Until the page hydrates, a send would post the plain form to the server.
  await expect(commentForm(page)).toHaveAttribute("data-hydrated", "");
});

test.afterEach(() => {
  expect(posts, "the comment form sent a request to the server").toEqual([]);
});

test("an empty send shows the errors, focuses the comment, and passes axe", async ({
  page,
  browserName,
}) => {
  const form = commentForm(page);
  await form.getByRole("button", { name: "Post comment" }).click();

  await expect(form.getByText("Write a comment.")).toBeVisible();
  await expect(form.getByText("Enter your name.")).toBeVisible();
  await expect(form.getByText("Enter your email.")).toBeVisible();
  await expect(form.getByRole("textbox", { name: "Comment", exact: true })).toBeFocused();
  expect(await scanUnlessFirefox(page, browserName)).toEqual([]);
});

test("a held comment shows to its writer, takes focus, and passes axe", async ({
  page,
  browserName,
}) => {
  await statusIs(page, "pending");
  await actionReturns(page, path, held(await postId(page)));
  await fillAndSend(page);

  // The page itself is an article too, so the comment is found by its mark.
  const comment = page.locator("article[data-own]");
  await expect(comment).toBeFocused();
  await expect(comment).toContainText("Love the parallax in the second level.");
  // The form is blank again for the next one.
  await expect(commentForm(page).getByRole("textbox", { name: "Comment", exact: true })).toHaveValue("");
  expect(await scanUnlessFirefox(page, browserName)).toEqual([]);
});

test("a held comment is still there for its writer on the next visit", async ({ page }) => {
  await statusIs(page, "pending");
  await actionReturns(page, path, held(await postId(page)));
  await fillAndSend(page);
  await expect(page.getByText(pendingNote)).toBeVisible();

  await page.reload();
  await expect(page.getByText(pendingNote)).toBeVisible();
});

test("a comment the studio trashed is let go", async ({ page }) => {
  await actionReturns(page, path, held(await postId(page)));
  await fillAndSend(page);
  await expect(page.getByText(pendingNote)).toBeVisible();

  await statusIs(page, "removed");
  await page.reload();
  await expect(commentForm(page)).toBeVisible();
  await expect(page.getByText(pendingNote)).toBeHidden();
  expect(await page.evaluate(() => localStorage.getItem("comments-posted"))).toBeNull();
});

test("an approved comment says it will show for everyone", async ({ page }) => {
  await statusIs(page, "approved");
  await actionReturns(page, path, held(await postId(page), { approved: true }));
  await fillAndSend(page);

  await expect(page.getByText("Approved. Everyone will see it in a minute or so.")).toBeVisible();
});

test("remembering the author fills the form on the next visit", async ({ page }) => {
  await statusIs(page, "pending");
  await actionReturns(page, path, held(await postId(page)));
  const form = commentForm(page);
  await form.getByRole("checkbox", { name: /Remember my name/ }).check();
  await fillAndSend(page);
  await expect(page.getByText(pendingNote)).toBeVisible();

  await page.reload();
  await expect(form.getByRole("textbox", { name: "Name", exact: true })).toHaveValue("Ada Lovelace");
  await expect(form.getByRole("textbox", { name: "Email", exact: true })).toHaveValue("ada@example.com");
  await expect(form.getByRole("checkbox", { name: /Remember my name/ })).toBeChecked();
});

test("a refused send says why, without a comment showing", async ({ page }) => {
  await actionReturns(page, path, { status: "limited" });
  await fillAndSend(page);

  await expect(commentForm(page).getByRole("alert")).toHaveText(
    "That's a lot of comments at once. Wait a few minutes and try again.",
  );
  await expect(page.getByText(pendingNote)).toBeHidden();
});

// The form was swapped for a blank one when the page hydrated, so a visitor
// on a slow phone who had started typing lost their comment.
test("what is typed before the page hydrates stays, and the remembered author fills the rest", async ({
  page,
}) => {
  await page.evaluate(() =>
    localStorage.setItem(
      "comment-author",
      JSON.stringify({ name: "Ada Lovelace", email: "ada@example.com" }),
    ),
  );
  // The page's scripts wait until the visitor has typed.
  let wake = () => {};
  const scripts = new Promise<void>((resolve) => (wake = resolve));
  await page.route("**/_next/static/chunks/*.js", async (route) => {
    await scripts;
    await route.continue();
  });
  await page.reload({ waitUntil: "domcontentloaded" });

  const form = commentForm(page);
  const comment = form.getByRole("textbox", { name: "Comment", exact: true });
  const name = form.getByRole("textbox", { name: "Name", exact: true });
  const email = form.getByRole("textbox", { name: "Email", exact: true });
  const notify = form.getByRole("checkbox", { name: "Email me when someone replies." });
  await expect(form).not.toHaveAttribute("data-hydrated");
  await comment.fill("Typed while the page was still waking up.");
  await name.fill("Grace Hopper");
  await notify.check();

  wake();
  await expect(form).toHaveAttribute("data-hydrated", "");
  await expect(comment).toHaveValue("Typed while the page was still waking up.");
  await expect(name).toHaveValue("Grace Hopper");
  await expect(email).toHaveValue("ada@example.com");
  await expect(notify).toBeChecked();
  await expect(form.getByRole("checkbox", { name: /Remember my name/ })).toBeChecked();
});

// What an open post's comments.json answers once someone else's comment is
// approved: the post's own list, and the new one.
async function commentArrives(page: Page, comment: object) {
  await page.route(
    (url) => url.pathname === `${path}/comments.json`,
    async (route) => {
      const { comments } = (await (await route.fetch()).json()) as { comments: object[] };
      return route.fulfill({ json: { comments: [...comments, comment] } });
    },
  );
}

const arrival = {
  _id: "comments.22222222-2222-4222-8222-222222222222",
  name: "Grace Hopper",
  body: "The boss fight music is great.",
  byStudio: false,
  parentId: null,
  createdAt: "2026-12-14T11:00:00Z",
};

test("a comment approved while the post is open joins it within a minute, without a reload", async ({
  page,
}) => {
  await page.clock.install();
  await page.reload();
  const heading = page.getByRole("heading", { name: /^Comments/ });
  const before = Number((await heading.textContent())?.match(/\((\d+)\)/)?.[1] ?? 0);
  await commentArrives(page, arrival);

  await page.clock.fastForward("01:05");

  await expect(page.getByText(arrival.body)).toBeVisible();
  await expect(heading).toHaveText(`Comments (${before + 1})`);
  await expect(page.locator('a[href="#comments"]')).toHaveText(
    `${before + 1} ${before + 1 === 1 ? "comment" : "comments"}`,
  );
  await expect(page.locator("[aria-live]").filter({ hasText: "since you opened" })).toHaveText(
    "1 new comment since you opened this page.",
  );
});

test("the visitor's own comment, once approved, takes its place without being announced as new", async ({
  page,
}) => {
  await page.clock.install();
  await page.reload();
  await statusIs(page, "pending");
  const id = await postId(page);
  await actionReturns(page, path, held(id));
  await fillAndSend(page);
  await expect(page.getByText(pendingNote)).toBeVisible();

  const mine = held(id).comment;
  await commentArrives(page, {
    _id: mine.id,
    name: mine.name,
    body: mine.body,
    byStudio: false,
    parentId: null,
    createdAt: mine.createdAt,
  });
  await page.clock.fastForward("01:05");

  await expect(page.getByText(pendingNote)).toBeHidden();
  await expect(page.getByText(mine.body)).toBeVisible();
  await expect(page.getByText("since you opened this page")).toHaveCount(0);
});

// An open post checks its comments.json every minute. CloudFront answers
// that from its copy, and it reaches every reader's browser.
test("every post's comments are cached whole, and never carry an email", async ({ page, request }) => {
  for (const post of await blogPostPaths(page)) {
    const response = await request.get(`${post}/comments.json`);
    expect(response.status(), post).toBe(200);
    expect(response.headers()["cache-control"], post).toMatch(/s-maxage=\d+/);
    const text = await response.text();
    expect(Array.isArray((JSON.parse(text) as { comments: unknown }).comments), post).toBe(true);
    expect(text, post).not.toMatch(/"email"\s*:/);
  }
});
