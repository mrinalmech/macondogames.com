"use client";

import { useLayoutEffect, useRef, useSyncExternalStore } from "react";
import { cx } from "@/lib/class-names";
import { HeldFrames } from "@/components/shared/held-frames/held-frames";
import {
  bigStarFirstFrame,
  bigStarFrames,
  smallStarFirstFrame,
  smallStarFrames,
} from "./stars/frames";
import { starSheet } from "./stars/star-sheet";
import styles from "./chrome-letters.module.scss";

function placeStars(letters: HTMLElement) {
  const fill = letters.querySelector<HTMLElement>("[data-fill]");
  if (!fill) return;
  const lines = [...fill.getClientRects()].filter((line) => line.height > 0);
  if (lines.length < 2) {
    letters.style.removeProperty("--star-wrap");
    letters.style.removeProperty("--star-inset");
    letters.style.removeProperty("--star-shift");
    return;
  }
  const bounds = letters.getBoundingClientRect();
  const first = lines[0];
  const last = lines[lines.length - 1];
  const lineBox = bounds.height / lines.length;
  // The lines past the first: the small star rises by this from the bottom,
  // and the big star drops by it from the top.
  letters.style.setProperty("--star-wrap", `${bounds.height - lineBox}px`);
  letters.style.setProperty("--star-inset", `${Math.max(0, bounds.right - last.right)}px`);
  letters.style.setProperty("--star-shift", `${first.left - bounds.left}px`);
}

// The title stays on one line unless its words are wider than the heading,
// for example under a reader's wider letter spacing. It is measured on one
// line each time, so it unwraps again once it fits. Comparing the words with
// the heading, not with the letters' own box, keeps Firefox's exact-fit
// rounding from wrapping a title that fits.
function fitLine(letters: HTMLElement) {
  const fill = letters.querySelector<HTMLElement>("[data-fill]");
  const heading = letters.parentElement;
  if (!fill || !heading) return;
  letters.removeAttribute("data-wrap");
  const words = document.createRange();
  words.selectNodeContents(fill);
  const width = words.getBoundingClientRect().width;
  if (width > heading.clientWidth + 1) letters.setAttribute("data-wrap", "");
}

// The sparkles are one sprite sheet. Requested with the page, it shared a
// phone's connection with the first view's frames, and the press page's side
// tube waited on it. The sparkles mount once the page has loaded.
// The first sparkle is a moment into the shine, so nothing is missed.
function subscribeToLoad(onLoad: () => void) {
  window.addEventListener("load", onLoad);
  return () => window.removeEventListener("load", onLoad);
}

function pageLoaded() {
  return document.readyState === "complete";
}

function serverLoaded() {
  return false;
}

export function ChromeFilters() {
  return (
    <svg className={styles.edgeFilter} aria-hidden="true">
      <filter
        id="feature-heading-smooth"
        x="-8%"
        y="-16%"
        width="116%"
        height="132%"
        colorInterpolationFilters="sRGB"
      >
        <feOffset in="SourceAlpha" dx="-3" dy="-2.2" result="darkWideShift" />
        <feComposite in="SourceAlpha" in2="darkWideShift" operator="out" result="darkWideRim" />
        <feFlood floodColor="#83aad8" result="darkWideInk" />
        <feComposite in="darkWideInk" in2="darkWideRim" operator="in" result="darkWide" />

        <feOffset in="SourceAlpha" dx="-2" dy="-1.4" result="darkMidShift" />
        <feComposite in="SourceAlpha" in2="darkMidShift" operator="out" result="darkMidRim" />
        <feFlood floodColor="#1853a7" result="darkMidInk" />
        <feComposite in="darkMidInk" in2="darkMidRim" operator="in" result="darkMid" />

        <feOffset in="SourceAlpha" dx="-1" dy="-0.7" result="darkNearShift" />
        <feComposite in="SourceAlpha" in2="darkNearShift" operator="out" result="darkNearRim" />
        <feFlood floodColor="#0a50a8" result="darkNearInk" />
        <feComposite in="darkNearInk" in2="darkNearRim" operator="in" result="darkNear" />

        <feOffset in="SourceAlpha" dx="0" dy="-2.6" result="aboveFoot" />
        <feComposite in="SourceAlpha" in2="aboveFoot" operator="out" result="footEdge" />

        <feOffset in="SourceAlpha" dx="2.6" dy="2" result="lightWideShift" />
        <feComposite in="SourceAlpha" in2="lightWideShift" operator="out" result="lightWideRim" />
        <feComposite in="lightWideRim" in2="footEdge" operator="out" result="lightWideCut" />
        <feFlood floodColor="#77d0f4" result="lightWideInk" />
        <feComposite in="lightWideInk" in2="lightWideCut" operator="in" result="lightWide" />

        <feOffset in="SourceAlpha" dx="1.7" dy="1.2" result="lightMidShift" />
        <feComposite in="SourceAlpha" in2="lightMidShift" operator="out" result="lightMidRim" />
        <feComposite in="lightMidRim" in2="footEdge" operator="out" result="lightMidCut" />
        <feFlood floodColor="#cdf2fd" result="lightMidInk" />
        <feComposite in="lightMidInk" in2="lightMidCut" operator="in" result="lightMid" />

        <feOffset in="SourceAlpha" dx="0.8" dy="0.5" result="lightNearShift" />
        <feComposite in="SourceAlpha" in2="lightNearShift" operator="out" result="lightNearRim" />
        <feComposite in="lightNearRim" in2="footEdge" operator="out" result="lightNearCut" />
        <feFlood floodColor="#e7f6ff" result="lightNearInk" />
        <feComposite in="lightNearInk" in2="lightNearCut" operator="in" result="lightNear" />

        <feComposite in="darkWide" in2="SourceGraphic" operator="over" result="bevel1" />
        <feComposite in="darkMid" in2="bevel1" operator="over" result="bevel2" />
        <feComposite in="darkNear" in2="bevel2" operator="over" result="bevel3" />
        <feComposite in="lightWide" in2="bevel3" operator="over" result="bevel4" />
        <feComposite in="lightMid" in2="bevel4" operator="over" result="bevel5" />
        <feComposite in="lightNear" in2="bevel5" operator="over" result="beveled" />
        <feGaussianBlur in="beveled" stdDeviation="0.55 0.08" result="soft" />
        <feComposite in="soft" in2="SourceAlpha" operator="in" />
      </filter>
      {/* The rim is the glyph's own edge. A larger region leaves a line beside the word. */}
      <filter
        id="chrome-shine-rim"
        primitiveUnits="objectBoundingBox"
        x="0%"
        y="0%"
        width="100%"
        height="100%"
        colorInterpolationFilters="sRGB"
      >
        <feMorphology in="SourceAlpha" operator="erode" radius="0.005 0.022" result="inset" />
        <feComposite in="SourceAlpha" in2="inset" operator="out" result="rim" />
        <feFlood floodColor="#ffffff" result="white" />
        <feComposite in="white" in2="rim" operator="in" />
      </filter>
    </svg>
  );
}

export function ChromeLetters({
  text,
  className,
  plateClassName,
  shineClassName,
  bigStarClassName,
  smallStarClassName,
}: {
  text: string;
  className?: string;
  plateClassName?: string;
  shineClassName?: string;
  bigStarClassName?: string;
  smallStarClassName?: string;
}) {
  const lettersRef = useRef<HTMLSpanElement>(null);
  const loaded = useSyncExternalStore(subscribeToLoad, pageLoaded, serverLoaded);

  useLayoutEffect(() => {
    const letters = lettersRef.current;
    if (!letters) return;

    const place = () => {
      fitLine(letters);
      placeStars(letters);
    };
    place();
    const observer = new ResizeObserver(place);
    observer.observe(letters);
    if (letters.parentElement) observer.observe(letters.parentElement);
    let cancelled = false;
    document.fonts.ready.then(() => {
      if (!cancelled) place();
    });
    return () => {
      cancelled = true;
      observer.disconnect();
    };
  }, []);

  // The sparkles are timed to the shine's sweep, which started with the page.
  // Frames that mount later take the sweep's start time, so they stay in step.
  useLayoutEffect(() => {
    const letters = lettersRef.current;
    if (!loaded || !letters) return;
    const sweep = letters.querySelector<HTMLElement>("[data-sheen]")?.getAnimations()[0];
    if (!sweep || sweep.startTime === null) return;
    for (const frame of letters.querySelectorAll<HTMLElement>("[data-sparkle] > *")) {
      for (const animation of frame.getAnimations()) animation.startTime = sweep.startTime;
    }
  }, [loaded]);

  return (
    <span
      ref={lettersRef}
      className={cx(styles.letters, className)}
      data-letters
    >
      <span className={cx(styles.plate, plateClassName)}>
        <span className={styles.fill} data-fill>
          {text}
        </span>
      </span>
      <span
        className={cx(styles.sheen, styles.wash, shineClassName)}
        aria-hidden
        data-sheen
      >
        {text}
      </span>
      <span className={cx(styles.sheen, styles.edge, shineClassName)} aria-hidden>
        {text}
      </span>
      <span
        className={cx(styles.bigStar, bigStarClassName)}
        aria-hidden="true"
        data-sparkle
      >
        {/* Each sparkle frame shows for one tick. */}
        {loaded ? (
          <HeldFrames
            sheet={starSheet}
            frames={bigStarFrames}
            first={bigStarFirstFrame}
            fetchPriority="low"
            className={styles.starFrame}
          />
        ) : null}
      </span>
      <span
        className={cx(styles.smallStar, smallStarClassName)}
        aria-hidden="true"
        data-sparkle
      >
        {loaded ? (
          <HeldFrames
            sheet={starSheet}
            frames={smallStarFrames}
            first={smallStarFirstFrame}
            fetchPriority="low"
            className={styles.starFrame}
          />
        ) : null}
      </span>
    </span>
  );
}
