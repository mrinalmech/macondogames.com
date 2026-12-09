"use client";

import Image, { type StaticImageData } from "next/image";
import { useEffect, useRef } from "react";
import { ChromeLetters } from "@/components/shared/chrome-letters/chrome-letters";
import enemies from "./enemies.webp";
import players from "./players.webp";
import { SteamWidget } from "./steam-widget/steam-widget";
import upgrades from "./upgrades.webp";
import styles from "./features.module.scss";
import chrome from "@/components/shared/chrome-letters/chrome-letters.module.scss";
import { prefersReducedMotion } from "@/lib/reduced-motion";

const features: {
  title: string;
  copy: string;
  image: StaticImageData;
  alt: string;
  from: "left" | "right";
}[] = [
  {
    title: "THE GOOD",
    copy: "Swap between Stormhammer, Nightblade, and Valkyrie, each with their own weapons and playstyle.",
    image: players,
    alt: "Three figures leaping into action - one in blue, one in red and one in green.",
    from: "left",
  },
  {
    title: "THE BAD",
    copy: "Battle across a globe-trotting campaign filled with a variety of bosses and enemies.",
    image: enemies,
    alt: "Four figures in a menacing pose, holding their weapons aloft.",
    from: "right",
  },
  {
    title: "AND THE UPGRADES",
    copy: "Earn points to unlock new weapons and gear upgrades that change up your gameplay.",
    image: upgrades,
    alt: "Three different guns, disassembled so you can see their interiors.",
    from: "left",
  },
];

// A picture that triggers with its top in this top share of the view was
// scrolled past rather than scrolled to.
const passedFraction = 0.25;

export function Features() {
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const list = listRef.current;
    if (!list) return;

    if (
      !("IntersectionObserver" in window) ||
      prefersReducedMotion()
    ) {
      return;
    }

    // The pictures render visible. Only those still below the view wait for
    // their slide, so a reload partway down paints the rest on the first frame.
    // iOS Safari paints the page on behind its toolbar, below innerHeight, so
    // on a touch screen the screen's own height bounds what is in view.
    const viewBottom = window.matchMedia("(pointer: coarse)").matches
      ? Math.max(window.innerHeight, window.screen.height)
      : window.innerHeight;
    const arts = [...list.querySelectorAll<HTMLElement>("[data-art]")].filter(
      (art) => art.getBoundingClientRect().top >= viewBottom,
    );
    for (const art of arts) art.dataset.hidden = "";

    const show = (art: HTMLElement, instant = false) => {
      if (!art.hasAttribute("data-hidden")) return;
      if (instant) art.dataset.instant = "";
      delete art.dataset.hidden;
    };

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          const art = entry.target as HTMLElement;
          // The slide marks a picture arriving from below. One whose top is
          // already high in the view was scrolled past, so it just appears.
          const viewHeight = entry.rootBounds?.height ?? window.innerHeight;
          const passed = entry.boundingClientRect.top < viewHeight * passedFraction;
          // A fast scroll can skip a picture's trigger. Anything above this
          // one has been passed too.
          for (const earlier of arts.slice(0, arts.indexOf(art))) {
            show(earlier, true);
            observer.unobserve(earlier);
          }
          show(art, passed);
          observer.unobserve(art);
        }
      },
      { threshold: 0.35 },
    );

    for (const art of arts) observer.observe(art);
    return () => observer.disconnect();
  }, []);

  return (
    <section className={styles.features}>
      <div className={styles.inner}>
        <div className={styles.widget}>
          <SteamWidget />
        </div>
        <div ref={listRef} className={styles.list}>
          {features.map((feature) => (
            <article
              key={feature.title}
              className={feature.from === "right" ? `${styles.row} ${styles.flip}` : styles.row}
            >
              <div className={styles.figure}>
                <div className={styles.art} data-art data-from={feature.from}>
                  <Image
                    src={feature.image}
                    alt={feature.alt}
                    sizes="(min-width: 48rem) 540px, 100vw"
                    className={styles.image}
                  />
                </div>
              </div>
              <div className={styles.copy}>
                <h2
                  className={chrome.heading}
                  {...(feature.title === "AND THE UPGRADES" ? { "data-corners": "as" } : {})}
                >
                  <ChromeLetters text={feature.title} />
                </h2>
                <p className={styles.body}>{feature.copy}</p>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
