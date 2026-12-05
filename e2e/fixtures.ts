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
};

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
});

export { expect };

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
