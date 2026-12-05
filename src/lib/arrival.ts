// A visit that lands with the hero in view can hold the home page's first
// screen back for the hero's opening, which replays on every load. One that
// lands below the hero, a reload or a back or forward visit, has to paint at
// once. This marks those with data-midway on <html> before the first paint.
//
// The browser restores a reload's scroll position only after the first paint,
// so the page notes as it unloads whether the hero was in view, and the next
// load reads that. A reload or a back or forward visit with no note counts as
// below the hero.
//
// The root layout inlines this in <head>. <html> carries
// suppressHydrationWarning, because the server does not render the attribute.
export const arrivalScript = `(() => {
  const key = () => "arrival:" + location.pathname + location.search;
  const entry = performance.getEntriesByType?.("navigation")[0];
  let note = null;
  try {
    note = sessionStorage.getItem(key());
  } catch {}
  if (entry && entry.type !== "navigate" && note !== "hero") {
    document.documentElement.setAttribute("data-midway", "");
  }
  addEventListener("pagehide", () => {
    // Home stays mounted, hidden, on other routes. A hidden hero has no box.
    const hero = document.querySelector("[data-hero]");
    const inView = hero !== null && hero.getBoundingClientRect().bottom > 0;
    try {
      sessionStorage.setItem(key(), inView ? "hero" : "below");
    } catch {}
  });
})();`;
