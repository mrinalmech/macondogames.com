// The home hero's opening starts once its first frame has loaded: the shade,
// the lights, the bezel, and the opening shot (img[data-first-frame]). A
// slow picture must not keep the hero blank, so the fade starts after this
// long regardless. hero.tsx reads the same ceiling.
export const heroHoldCeilingMs = 1000;

// A phone gives up sooner. The hold sat in front of the home page's largest
// paint on a throttled phone, and the order stays the same: the monitor
// frame still shows whole (frame-reveal.ts), and the copy still follows the
// scene. Below this width the hero scales down with the window.
export const heroPhoneQuery = "(max-width: 810px)";
export const heroPhoneHoldCeilingMs = 300;

// Waiting for hydration put the whole JavaScript bundle in front of the
// home page's largest paint, about 8.6 seconds on a throttled phone. This
// starts the scene fade from the server's markup instead: it moves the hero
// from data-intro="hold" to "scene" (to "copy" under reduced motion) as
// soon as the first frame is ready.
// The hero component carries on from whichever phase it finds.
//
// The root layout inlines this in <head>. The hero's section carries
// suppressHydrationWarning, because the attribute may change before React
// hydrates it.
export const heroOpeningScript = `(() => {
  const start = () => {
    const hero = document.querySelector("[data-hero]");
    if (!hero || hero.getAttribute("data-intro") !== "hold") return;

    let started = false;
    const open = () => {
      if (started) return;
      started = true;
      clearTimeout(timer);
      if (hero.getAttribute("data-intro") !== "hold") return;
      // Reduced motion shows the scene and the copy together, with no fade.
      const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
      hero.setAttribute("data-intro", reduce ? "copy" : "scene");
    };
    const ceiling = matchMedia(${JSON.stringify(heroPhoneQuery)}).matches
      ? ${heroPhoneHoldCeilingMs}
      : ${heroHoldCeilingMs};
    const timer = setTimeout(open, ceiling);

    const ready = (img) =>
      (img.complete
        ? Promise.resolve()
        : new Promise((resolve) => {
            img.addEventListener("load", resolve, { once: true });
            img.addEventListener("error", resolve, { once: true });
          })
      ).then(() => img.decode?.().catch(() => undefined));

    Promise.all([...hero.querySelectorAll("img[data-first-frame]")].map(ready)).then(open);
  };

  // The hero's pictures are all in the document once it has been parsed.
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", start, { once: true });
  } else {
    start();
  }
})();`;
