import AxeBuilder from "@axe-core/playwright";
import { test as base, expect, type Page } from "@playwright/test";

type Consent = "granted" | "denied" | "unset";

type Fixtures = {
  // The visitor's saved cookie answer when the test starts. Most tests start
  // with an answer, so the banner stays out of the way. The consent tests
  // and the accessibility scan start without one.
  consent: Consent;
  // Requests the page made to Google Analytics. The tests answer them, so
  // nothing reaches Google.
  analyticsRequests: string[];
  // What the chat panel sent to /api/chat. The tests answer as Janice, so no
  // test reaches the model. A test can answer differently with page.route.
  chatRequests: { messages: { role: string; text: string }[]; token: string }[];
};

// Janice's canned reply, streamed as the route streams it.
export const chatReply = "The press kit is at /press.";

export function chatStream(...events: object[]) {
  return events.map((event) => `${JSON.stringify(event)}\n`).join("");
}

export const test = base.extend<Fixtures>({
  consent: ["denied", { option: true }],

  analyticsRequests: [
    async ({ context, consent, baseURL }, use) => {
      const requests: string[] = [];

      await context.route(
        /^https:\/\/([^/]+\.)?(googletagmanager\.com|google-analytics\.com|analytics\.google\.com)\//,
        (route) => {
          requests.push(route.request().url());
          const script = route.request().url().includes("/gtag/js");
          return route.fulfill(
            script
              ? { contentType: "text/javascript", body: "window.__gtagStub = true;" }
              : { status: 204 },
          );
        },
      );

      if (consent !== "unset") {
        await context.addCookies([{ name: "consent", value: consent, url: baseURL }]);
      }

      await use(requests);
    },
    { auto: true },
  ],

  chatRequests: [
    async ({ context }, use) => {
      const requests: Fixtures["chatRequests"] = [];

      await context.route(
        (url) => url.pathname === "/api/chat",
        (route) => {
          requests.push(route.request().postDataJSON());
          return route.fulfill({
            contentType: "application/x-ndjson",
            body: chatStream(
              { type: "text", text: chatReply.slice(0, 20) },
              { type: "text", text: chatReply.slice(20) },
              { type: "end", reason: "done" },
            ),
          });
        },
      );

      await use(requests);
    },
    { auto: true },
  ],
});

export { expect };

// The events the site queued for Google Analytics, as [name, params]. The
// tag is a stub under test, so the events stay in the page's dataLayer.
export async function analyticsEvents(page: Page) {
  return page.evaluate(() =>
    ((window as { dataLayer?: ArrayLike<unknown>[] }).dataLayer ?? [])
      .map((command) => Array.from(command))
      .filter((command) => command[0] === "event")
      .map(([, name, params]) => [name, params ?? {}]),
  );
}

// A stand-in for reCAPTCHA, for a build made with a site key.
export async function stubRecaptcha(page: Page) {
  await page.route(/^https:\/\/www\.google\.com\/recaptcha\/api\.js/, (route) =>
    route.fulfill({
      contentType: "text/javascript",
      body: "window.grecaptcha = { ready: (done) => done(), execute: () => Promise.resolve('e2e') };",
    }),
  );
}

// Answers a form's server action in the browser, as the server would, so a
// test can see what follows a send while nothing reaches the server. An
// action is a POST to the page, and its reply is React's Flight stream: row 0
// points at row 1, which holds the result, or with an E, a thrown error.
async function answerAction(page: Page, pathname: string, row: string) {
  await page.route(
    (url) => url.pathname === pathname,
    (route) =>
      route.request().method() === "POST"
        ? route.fulfill({
            contentType: "text/x-component",
            body: `0:{"a":"$@1","f":"","b":""}\n1:${row}\n`,
          })
        : route.fallback(),
  );
}

export function actionReturns(page: Page, pathname: string, result: object) {
  return answerAction(page, pathname, JSON.stringify(result));
}

// A server error reaches the browser as its digest alone.
export function actionThrows(page: Page, pathname: string, digest: string) {
  return answerAction(page, pathname, `E${JSON.stringify({ digest })}`);
}

// The site's own pages, read from the sitemap the build serves, so a new
// page or post is covered without editing the tests.
export async function sitemapPaths(page: Page) {
  const response = await page.request.get("/sitemap.xml");
  expect(response.ok()).toBe(true);
  const xml = await response.text();
  return [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => new URL(match[1]).pathname);
}

export async function blogPostPaths(page: Page) {
  return (await sitemapPaths(page)).filter((path) => path.startsWith("/blog/"));
}

// The page's axe errors, under the rules the site keeps to. site.spec.ts
// scans every page with it, chat.spec.ts the open chat panel, and the form
// specs each form's errors and what follows a send.
export async function scan(page: Page) {
  const results = await new AxeBuilder({ page })
    // Links with one name must go to one place. axe tags this rule AAA and
    // experimental, so the tags below leave it out. A rule enabled here runs
    // on top of them. options() replaces the options, so it comes first.
    .options({ rules: { "identical-links-same-purpose": { enabled: true } } })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"])
    .analyze();
  return results.violations.map((violation) => ({
    rule: violation.id,
    impact: violation.impact,
    nodes: violation.nodes.map((node) => node.target.join(" ")),
  }));
}
