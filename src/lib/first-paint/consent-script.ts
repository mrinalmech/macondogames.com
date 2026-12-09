// The cookie that holds the visitor's answer to the cookie banner. consent.ts
// reads and writes it in the browser. This file stays free of React, so the
// server layout can import the script below.
export const consentCookie = "consent";
export const consentPattern = new RegExp(`(?:^|;\\s*)${consentCookie}=(granted|denied)(?:;|$)`);

// The server renders the banner for everyone, held back by its stylesheet.
// The root layout inlines this in <head>, so a visitor with no answer gets
// data-consent-ask on <html> and the banner paints with the page instead of
// after hydration. A late banner became the page's largest paint.
export const consentScript = `(() => {
  if (!${consentPattern}.test(document.cookie)) {
    document.documentElement.setAttribute("data-consent-ask", "");
  }
})();`;
