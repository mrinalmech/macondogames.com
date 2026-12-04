// Google Analytics 4, loaded only after the visitor accepts cookies. Without
// a measurement ID (local dev) there is no banner and no tag.
export const gaId = process.env.NEXT_PUBLIC_GA_ID ?? "";
export const gaScript = `https://www.googletagmanager.com/gtag/js?id=${gaId}`;

type DisableKey = `ga-disable-${string}`;

declare global {
  interface Window {
    dataLayer?: unknown[];
    [key: DisableKey]: boolean | undefined;
  }
}

const disableKey: DisableKey = `ga-disable-${gaId}`;
let started = false;

// gtag.js reads commands only as Arguments objects. An array pushed in their
// place is ignored, so this cannot take rest parameters.
const gtag: (...args: unknown[]) => void = function () {
  window.dataLayer ??= [];
  // eslint-disable-next-line prefer-rest-params -- gtag.js needs the Arguments object itself.
  window.dataLayer.push(arguments);
};

// Queues the setup before gtag.js arrives. The script reads the queue when it runs.
export function grantAnalytics() {
  window[disableKey] = false;

  if (started) {
    gtag("consent", "update", { analytics_storage: "granted" });
    return;
  }

  started = true;
  // Analytics only. The ad signals stay denied, and the property has
  // Google signals and ads personalization turned off as well.
  gtag("consent", "default", {
    analytics_storage: "granted",
    ad_storage: "denied",
    ad_user_data: "denied",
    ad_personalization: "denied",
  });
  gtag("js", new Date());
  gtag("config", gaId, {
    allow_google_signals: false,
    allow_ad_personalization_signals: false,
  });
}

// A withdrawn answer stops the tag that already loaded in this tab and
// deletes the cookies it set. A tab opened later never loads it.
export function revokeAnalytics() {
  if (started) {
    gtag("consent", "update", { analytics_storage: "denied" });
    window[disableKey] = true;
  }
  clearAnalyticsCookies();
}

// GA writes _ga and _ga_<id> on the widest domain it can, so try each one.
function clearAnalyticsCookies() {
  const names = document.cookie
    .split(";")
    .map((cookie) => cookie.split("=")[0].trim())
    .filter((name) => name === "_ga" || name.startsWith("_ga_"));
  if (names.length === 0) return;

  const labels = location.hostname.split(".");
  const domains = [""];
  for (let i = 0; i < labels.length - 1; i++) {
    domains.push(`; Domain=.${labels.slice(i).join(".")}`);
  }

  for (const name of names) {
    for (const domain of domains) {
      document.cookie = `${name}=; Max-Age=0; Path=/${domain}`;
    }
  }
}

export function trackEvent(name: string, params?: Record<string, string>) {
  if (!started || window[disableKey]) return;
  gtag("event", name, params);
}
