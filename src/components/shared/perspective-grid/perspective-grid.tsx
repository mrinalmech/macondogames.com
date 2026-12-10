"use client";

import { usePathname } from "next/navigation";
import { useLayoutEffect, useRef } from "react";
import styles from "./perspective-grid.module.scss";

const gap = 56;
const ns = "http://www.w3.org/2000/svg";

function clip(x0: number, y0: number, x1: number, y1: number, w: number, h: number) {
  const inside = (x: number, y: number) =>
    (x < 0 ? 1 : x > w ? 2 : 0) | (y < 0 ? 4 : y > h ? 8 : 0);
  let c0 = inside(x0, y0);
  let c1 = inside(x1, y1);

  for (let i = 0; i < 16; i++) {
    if (!(c0 | c1)) return [x0, y0, x1, y1] as const;
    if (c0 & c1) return null;
    const c = c0 || c1;
    let x = x0;
    let y = y0;
    if (c & 4) {
      x = x0 + ((x1 - x0) * (0 - y0)) / (y1 - y0);
      y = 0;
    } else if (c & 8) {
      x = x0 + ((x1 - x0) * (h - y0)) / (y1 - y0);
      y = h;
    } else if (c & 1) {
      y = y0 + ((y1 - y0) * (0 - x0)) / (x1 - x0);
      x = 0;
    } else {
      y = y0 + ((y1 - y0) * (w - x0)) / (x1 - x0);
      x = w;
    }
    if (c === c0) {
      x0 = x;
      y0 = y;
      c0 = inside(x0, y0);
    } else {
      x1 = x;
      y1 = y;
      c1 = inside(x1, y1);
    }
  }

  return null;
}

// The bezel's top edge, as the row each column's ink starts on (0 for a
// clear column). Read once per picture: the pixels themselves, megabytes
// for the 3406px bezel, are let go at once.
type Crown = { tops: Uint16Array; width: number; height: number };

// Kept for the visit by file, so a return to the home page reads no pixels.
const crowns = new Map<string, Crown>();

function readCrown(img: HTMLImageElement) {
  const key = img.currentSrc || img.src;
  const crown = crowns.get(key) ?? scanCrown(img);
  if (crown) crowns.set(key, crown);
  return crown;
}

function scanCrown(img: HTMLImageElement): Crown | null {
  const canvas = document.createElement("canvas");
  const width = (canvas.width = img.naturalWidth);
  const height = (canvas.height = img.naturalHeight);
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context || width === 0) return null;
  context.drawImage(img, 0, 0);
  const { data } = context.getImageData(0, 0, width, height);
  canvas.width = 0;

  const tops = new Uint16Array(width);
  for (let x = 0; x < width; x++) {
    for (let y = 0; y < height; y++) {
      if (data[(y * width + x) * 4 + 3] > 24) {
        tops[x] = y;
        break;
      }
    }
  }
  return { tops, width, height };
}

// The bezel's top edge is not level: dishes stick up and the shoulders
// fall away. The cover runs to the lowest of those starts in view, so the
// open pixels above the frame stay filled. The artwork paints over it.
// The picture is drawn with object-fit: contain, so the phone's copy, only
// the frame's middle, sits centered in the full frame's box.
function bezelCover(img: HTMLImageElement, { tops, width, height }: Crown) {
  const rect = img.getBoundingClientRect();
  const scale = Math.min(rect.width / width, rect.height / height);
  const left = rect.left + (rect.width - width * scale) / 2;
  const top = rect.top + (rect.height - height * scale) / 2;
  const viewLeft = Math.max(0, Math.floor((0 - left) / scale));
  const viewRight = Math.min(width - 1, Math.ceil((window.innerWidth - left) / scale));
  let lowest = 0;

  for (let x = viewLeft; x <= viewRight; x += 4) {
    if (tops[x] > lowest) lowest = tops[x];
  }

  return top + lowest * scale;
}

function drawGrid(svg: SVGSVGElement, width: number, height: number) {
  svg.setAttribute("viewBox", `0 0 ${width} ${height}`);
  svg.replaceChildren();

  const add = (x0: number, y0: number, x1: number, y1: number) => {
    const line = document.createElementNS(ns, "line");
    line.setAttribute("x1", String(x0));
    line.setAttribute("y1", String(y0));
    line.setAttribute("x2", String(x1));
    line.setAttribute("y2", String(y1));
    svg.appendChild(line);
  };

  const vpX = width / 2;
  const vpY = -height * 0.35;
  const span = height - vpY;
  const step = gap / span;
  let z = 1;

  while (z < 40) {
    const y = vpY + span / z;
    if (y < 0) break;
    if (y <= height) add(0, y, width, y);
    z += step;
  }

  const xAtBottom = (x: number, y: number) => vpX + ((height - vpY) * (x - vpX)) / (y - vpY);
  const start = Math.floor(xAtBottom(0, 0) / gap) * gap;
  const end = xAtBottom(width, 0);

  for (let x = start; x <= end; x += gap) {
    const segment = clip(vpX, vpY, x, height, width, height);
    if (segment) add(...segment);
  }
}

export function PerspectiveGrid() {
  const pathname = usePathname();
  const skyRef = useRef<HTMLDivElement>(null);
  const coverRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  // The floor fades in once, with the hero intro, when the site opens on
  // home with the hero in view (no data-midway, see src/lib/first-paint/arrival.ts). Any
  // other arrival shows it at once: a visit that lands below the hero,
  // another page, or a later visit to home.
  // undefined until the first route decides; null once no fade is left.
  const fadeRoute = useRef<string | null | undefined>(undefined);
  const faded = useRef(false);

  useLayoutEffect(() => {
    const page = document.querySelector<HTMLElement>("[data-page]");
    const hero = document.querySelector<HTMLElement>("[data-hero]");
    const img = document.querySelector<HTMLImageElement>("[data-bezel]");
    const sky = skyRef.current;
    const cover = coverRef.current;
    const svg = svgRef.current;
    if (!page || !svg || !sky || !cover) return;

    const showInstant = () => {
      svg.classList.add(styles.instant);
      svg.style.visibility = "visible";
      svg.classList.add(styles.shown);
    };

    // Snap to clear, then drop the snap so the next paint can fade up.
    // A second pass on this visit must not do it again.
    const fadeIn = () => {
      faded.current = true;
      svg.classList.add(styles.instant);
      svg.classList.remove(styles.shown);
      svg.style.visibility = "visible";
      void svg.getBoundingClientRect();
      svg.classList.remove(styles.instant);
      svg.classList.add(styles.shown);
    };

    // Other routes keep the floor mounted but hidden, so a return can
    // show it without playing the fade again.
    const conceal = () => {
      svg.style.visibility = "hidden";
      delete sky.dataset.ready;
      sky.style.height = "0";
      cover.style.height = "0";
    };

    // A cached route can leave a hero or a floor in the document with no
    // box. Only a visible one gets the grid.
    const floor = document.querySelector<HTMLElement>("[data-floor]");
    const onHome = !!hero && !!img && hero.getClientRects().length > 0;
    const floorVisible = !!floor && floor.getClientRects().length > 0;
    const onFloor = !onHome && floorVisible;
    // The first route decides. Leaving it gives up a fade that has not run.
    // A second pass on the same route keeps the choice.
    if (fadeRoute.current === undefined) {
      // The scroll position may not be restored yet, so it cannot decide.
      const midway = document.documentElement.hasAttribute("data-midway");
      fadeRoute.current = onHome && !midway ? pathname : null;
    } else if (fadeRoute.current !== pathname) {
      fadeRoute.current = null;
    }
    const fadingHere = fadeRoute.current === pathname && !faded.current;

    if (!onHome) {
      if (!onFloor) {
        conceal();
        return;
      }

      let frame = 0;
      const draw = () => {
        const viewWidth = svg.clientWidth;
        const viewHeight = svg.clientHeight;
        if (viewWidth > 0 && viewHeight > 0) drawGrid(svg, viewWidth, viewHeight);
      };
      const schedule = () => {
        cancelAnimationFrame(frame);
        frame = requestAnimationFrame(draw);
      };

      showInstant();
      schedule();
      // The grid spans the page, so a resize of the window resizes it.
      const observer = new ResizeObserver(schedule);
      observer.observe(svg);

      return () => {
        cancelAnimationFrame(frame);
        observer.disconnect();
        conceal();
      };
    }

    let edge: Crown | null = null;
    let frame = 0;

    if (!hero || !img) return;

    if (!fadingHere) showInstant();

    const reveal = () => {
      if (!fadingHere || faded.current) return;
      const intro = hero.getAttribute("data-intro");
      // With the wordmark and the copy (and Janice's monitor).
      if (intro === "copy" || intro === "play") fadeIn();
    };

    const introObserver = new MutationObserver(reveal);
    introObserver.observe(hero, { attributes: true, attributeFilter: ["data-intro"] });
    reveal();

    const place = (layer: HTMLElement, top: number, height: number) => {
      layer.style.top = `${top}px`;
      layer.style.left = "0";
      layer.style.width = `${page.clientWidth}px`;
      layer.style.height = `${height}px`;
    };

    const draw = () => {
      if (!edge) return;
      const pageRect = page.getBoundingClientRect();
      const heroRect = hero.getBoundingClientRect();
      const top = heroRect.top - pageRect.top;
      const height = heroRect.height;
      const crown = bezelCover(img, edge) - heroRect.top;
      place(sky, top, height);
      place(cover, top, height);
      cover.style.clipPath = `inset(0 0 ${Math.max(0, height - crown)}px 0)`;
      sky.dataset.ready = "";
      // The plane is pinned to the view. The page scrolls across it.
      const viewWidth = svg.clientWidth;
      const viewHeight = svg.clientHeight;
      if (viewWidth > 0 && viewHeight > 0) drawGrid(svg, viewWidth, viewHeight);
      if (!fadingHere || faded.current) svg.style.visibility = "visible";
    };

    const schedule = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(draw);
    };

    const read = () => {
      if (!img.naturalWidth) return;
      edge = readCrown(img);
      schedule();
    };

    if (img.complete && img.naturalWidth) read();
    else img.addEventListener("load", read);

    // The grid and the hero span the page, so a resize of the window
    // resizes them.
    const observer = new ResizeObserver(schedule);
    observer.observe(svg);
    observer.observe(hero);

    return () => {
      cancelAnimationFrame(frame);
      img.removeEventListener("load", read);
      observer.disconnect();
      introObserver.disconnect();
      delete sky.dataset.ready;
      conceal();
    };
  }, [pathname]);

  return (
    <>
      <div ref={skyRef} className={styles.sky} aria-hidden="true" />
      <div className={styles.floor} aria-hidden="true">
        <svg ref={svgRef} className={styles.grid} />
      </div>
      <div ref={coverRef} className={styles.cover} aria-hidden="true" />
    </>
  );
}
