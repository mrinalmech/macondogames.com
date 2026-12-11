"use client";

import Image, { getImageProps } from "next/image";
import { Fragment, useEffect, useRef, useState } from "react";
import { flushSync, preload } from "react-dom";
import { HeldFrames } from "@/components/shared/held-frames/held-frames";
import { sheetSizes } from "@/components/shared/held-frames/sprite-sheet";
import {
  heroHoldCeilingMs,
  heroPhoneHoldCeilingMs,
  heroPhoneQuery,
} from "@/lib/first-paint/hero-opening";
import { pitchLines } from "@/lib/game-copy";
import { prefersReducedMotion } from "@/lib/reduced-motion";
import { site } from "@/lib/site";
import l1 from "./l1.png";
import l2 from "./l2.png";
import { logoShineFrames } from "./logo/frames";
import { logoShineSheet } from "./logo/shine-sheet";
import logo from "./logo/logo.png";
import monitor from "./monitor.webp";
import monitorNarrow from "./monitor-narrow.webp";
import shot0 from "./screenshots/0.png";
import shot1 from "./screenshots/1.png";
import shot2 from "./screenshots/2.png";
import shot3 from "./screenshots/3.png";
import shot4 from "./screenshots/4.png";
import wallshade from "./wallshade.png";
import wallshadeAvif from "./wallshade.avif";
import styles from "./hero.module.scss";

const screenshots = [shot0, shot1, shot2, shot3, shot4];
const [openingShot, ...reel] = screenshots;

type Intro = "hold" | "scene" | "copy" | "play";

function whenImageReady(img: HTMLImageElement) {
  const decode = () => img.decode?.().catch(() => undefined);

  if (img.complete) return decode();

  return new Promise<void>((resolve) => {
    const finish = () => resolve();
    img.addEventListener("load", finish, { once: true });
    img.addEventListener("error", finish, { once: true });
  }).then(decode);
}

function holdCeiling(ms: number) {
  let timer = 0;
  const promise = new Promise<void>((resolve) => {
    timer = window.setTimeout(resolve, ms);
  });

  return { promise, clear: () => window.clearTimeout(timer) };
}

function whenFaded(element: HTMLElement) {
  return new Promise<void>((resolve) => {
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      element.removeEventListener("transitionend", onEnd);
      window.clearTimeout(timer);
      resolve();
    };
    const onEnd = (event: TransitionEvent) => {
      if (event.target !== element || event.propertyName !== "opacity") return;
      finish();
    };

    element.addEventListener("transitionend", onEnd);
    const duration = Number.parseFloat(
      getComputedStyle(element).transitionDuration,
    );
    const timer = window.setTimeout(
      finish,
      (Number.isFinite(duration) ? duration : 0.8) * 1000 + 80,
    );
  });
}

// The bezel is 3406px wide and centered, and a window narrower than this shows
// at most its middle 1079px (below 810px the hero scales, still showing 810px
// of it). monitor-narrow.webp is only that middle: the 1140px of the frame
// between its wings, at the same height. The img keeps the full picture's
// box, and object-fit (hero.module.scss) centers the narrow copy in it, so
// the layout and every reader of [data-bezel] see one picture. A phone used
// to download the full width with clear wings, 264 KB at 3840px, and the
// opening screenshot waited for it; the middle alone is a 1080px file.
// The canvas is 3406px wide at --scale, which is 1 from 810px up and shrinks
// with the width below that. At the default quality the 3840px copy is about
// 110 KB, against 780 KB at 90, so the bezel arrives with the rest of the
// first frame.
const bezelSizes = "(max-width: 810px) 420vw, 3406px";
// The narrow copy paints at 1140px of the canvas: 1140/810 of the window
// below 810px.
const narrowBezelSizes = "(max-width: 810px) 141vw, 1140px";
const narrowBezel = "(max-width: 1079px)";
const wideBezel = "(min-width: 1080px)";

function Bezel() {
  const { props: wide } = getImageProps({
    src: monitor,
    alt: "",
    sizes: bezelSizes,
    loading: "eager",
  });
  const {
    props: { srcSet: narrow, src: narrowSrc },
  } = getImageProps({ src: monitorNarrow, alt: "", sizes: narrowBezelSizes });
  // Each width preloads only its own copy. next/image's preload prop has no
  // media query, so it would fetch both.
  preload(wide.src, {
    as: "image",
    imageSrcSet: wide.srcSet,
    imageSizes: bezelSizes,
    media: wideBezel,
  });
  preload(narrowSrc, {
    as: "image",
    imageSrcSet: narrow,
    imageSizes: narrowBezelSizes,
    media: narrowBezel,
  });

  return (
    <picture className={styles.picture}>
      <source
        media={narrowBezel}
        srcSet={narrow}
        sizes={narrowBezelSizes}
      />
      <img
        {...wide}
        alt=""
        data-bezel=""
        data-first-frame=""
        data-part=""
        className={styles.bezel}
      />
    </picture>
  );
}

// The wordmark's width, --logo-w in hero.module.scss, also depends on the
// hero's height, but it never passes --logo-open, which depends only on the
// width. This is --logo-open: the cap from 771px up, then the cave opening
// (73.3vw - 40px), then the header marks (125.2vw - 240px), then the floor.
const logoSizes =
  "(min-width: 771px) 525px, (min-width: 385px) calc(73.3vw - 40px), (min-width: 288px) calc(125.2vw - 240px), 120px";

// The shine frames are windows on one sheet, which paints wider than the
// wordmark by the sheet\'s width over a frame\'s.
const shineSizes = sheetSizes(logoSizes, logoShineSheet.picture, 1024);

// The wall shade is a soft, semi-transparent gradient. The optimizer keeps
// transparency at full quality, which left it at about 100 KB, the heaviest
// picture the opening waits for. wallshade.avif is encoded by hand at about
// 19 KB with no visible change (a lossy WebP at that size bands the
// gradient). It is painted at its own 748px, so one file serves every screen.
// A browser without AVIF gets the optimized picture.
function Shade() {
  const { props } = getImageProps({
    src: wallshade,
    alt: "",
    loading: "eager",
  });
  return (
    <picture className={styles.picture}>
      <source type="image/avif" srcSet={wallshadeAvif.src} />
      <img {...props} alt="" data-first-frame="" className={styles.shade} />
    </picture>
  );
}

export function Hero() {
  const sceneRef = useRef<HTMLDivElement>(null);
  const copyRef = useRef<HTMLDivElement>(null);
  const phase = useRef<Intro>("hold");
  const [intro, setIntro] = useState<Intro>("hold");

  function advance(next: Intro) {
    phase.current = next;
    setIntro(next);
  }

  useEffect(() => {
    // Home stays mounted, hidden, on other routes. This effect runs again
    // when it is shown. A finished intro must not start over.
    if (phase.current === "play") return;

    const scene = sceneRef.current;
    const copy = copyRef.current;
    if (!scene || !copy) return;

    // heroOpeningScript (src/lib/first-paint/hero-opening.ts) may have started the
    // opening before hydration. Carry on from the phase it reached.
    const reached = scene.parentElement?.getAttribute("data-intro");
    if (
      phase.current === "hold" &&
      (reached === "scene" || reached === "copy")
    ) {
      advance(reached);
    }

    let cancelled = false;
    const ceiling = holdCeiling(
      window.matchMedia(heroPhoneQuery).matches
        ? heroPhoneHoldCeilingMs
        : heroHoldCeilingMs,
    );
    // The visible frame is the shade, the lights, the bezel, and the opening
    // shot. The wordmark catches up during the scene fade. The reel and the
    // shine frames mount at "play", which is when they become visible.
    const firstFrame = [
      ...scene.querySelectorAll<HTMLImageElement>("img[data-first-frame]"),
    ];
    const wordmark = copy.querySelector<HTMLImageElement>("img[data-wordmark]");

    (async () => {
      if (phase.current === "hold") {
        await Promise.race([
          Promise.all(firstFrame.map(whenImageReady)),
          ceiling.promise,
        ]);
        ceiling.clear();
        if (cancelled) return;
      }

      const wordmarkReady = wordmark
        ? whenImageReady(wordmark)
        : Promise.resolve();

      if (prefersReducedMotion()) {
        if (phase.current !== "copy") flushSync(() => advance("copy"));
        return;
      }

      if (phase.current === "hold") {
        flushSync(() => advance("scene"));
        await Promise.all([whenFaded(scene), wordmarkReady]);
        if (cancelled) return;
      } else if (phase.current === "scene") {
        // The opening script started the fade before hydration. Wait out
        // whatever is left of it.
        const fading = scene
          .getAnimations()
          .map((fade) => fade.finished.catch(() => undefined));
        await Promise.all([...fading, wordmarkReady]);
        if (cancelled) return;
      }

      if (phase.current === "scene") {
        flushSync(() => advance("copy"));
        await whenFaded(copy);
        if (cancelled) return;
      }

      if (phase.current === "copy") advance("play");
    })();

    return () => {
      cancelled = true;
      ceiling.clear();
    };
  }, []);

  return (
    <section
      className={styles.hero}
      data-hero
      data-intro={intro}
      // heroOpeningScript can move data-intro on before hydration.
      suppressHydrationWarning
    >
      <div ref={sceneRef} className={styles.scene}>
        <Shade />
        <Image
          src={l2}
          alt=""
          loading="eager"
          data-first-frame=""
          className={styles.l2}
        />
        <Image
          src={l2}
          alt=""
          loading="eager"
          data-first-frame=""
          className={`${styles.l2} ${styles.flip}`}
        />
        <Image
          src={l1}
          alt=""
          loading="eager"
          data-first-frame=""
          className={styles.l1}
        />
        <Image
          src={l1}
          alt=""
          loading="eager"
          data-first-frame=""
          className={`${styles.l1} ${styles.flip}`}
        />
        {/* One frame, shown whole (see frame-reveal.ts). The scene can fade in
            at the hold ceiling while the bezel is still loading, and the shot
            must not show on its own. */}
        <div className={styles.monitor} data-frame="" suppressHydrationWarning>
          <div className={styles.screen} aria-hidden>
            <Image
              src={openingShot}
              alt=""
              sizes="620px"
              preload
              data-first-frame=""
              data-part=""
              className={styles.shot}
            />
            {intro === "play"
              ? reel.map((shot) => (
                  <Image
                    key={shot.src}
                    src={shot}
                    alt=""
                    sizes="620px"
                    loading="lazy"
                    className={styles.shot}
                  />
                ))
              : null}
            {/* The screen powering on with the opening (hero.module.scss). */}
            <div className={styles.power} data-power="" />
          </div>
          <Bezel />
        </div>
      </div>
      <div ref={copyRef} className={styles.copy}>
        <div className={styles.wordmark}>
          {/* The game's wordmark is the page's one level-one heading. */}
          <h1>
            <Image
              src={logo}
              alt={site.featuredGame.title}
              loading="eager"
              // logoSizes follows the width hero.module.scss gives the wordmark.
              sizes={logoSizes}
              data-wordmark=""
              className="h-auto w-full"
            />
          </h1>
          <div className={styles.shine} aria-hidden>
            {intro === "play" ? (
              <HeldFrames
                sheet={logoShineSheet}
                frames={logoShineFrames}
                className={styles.frame}
                sizes={shineSizes}
                loading="lazy"
              />
            ) : null}
          </div>
        </div>
        <div className={styles.caption}>
          <p className={styles.pitch}>
            <span>SUIT UP.</span> <br />
            <span>SHOOT &apos;EM UP.</span> <br />
            <span>LEVEL UP.</span>
          </p>
          <p className={styles.blurb}>
            {pitchLines.map((line, index) => (
              <Fragment key={line}>
                {index > 0 ? (
                  <>
                    {" "}
                    <br />
                  </>
                ) : null}
                {line}
              </Fragment>
            ))}
          </p>
        </div>
      </div>
    </section>
  );
}
