import type { StaticImageData } from "next/image";

// An animation's pictures, one tick each at the strip's frame rate. A picture
// held longer is written [picture, ticks] and still drawn once. The keyframes
// in _motion.scss (frame-hold) go up to three ticks.
export type Ticks = 1 | 2 | 3;
export type FrameEntry = StaticImageData | readonly [StaticImageData, Ticks];

export type HeldFrame = {
  src: StaticImageData;
  // The tick the picture shows on, counted from the strip's first.
  tick: number;
  ticks: Ticks;
};

export function timeline(entries: readonly FrameEntry[]): HeldFrame[] {
  let tick = 0;
  return entries.map((entry) => {
    const [src, ticks] = Array.isArray(entry)
      ? (entry as readonly [StaticImageData, Ticks])
      : [entry as StaticImageData, 1 as const];
    const frame = { src, tick, ticks };
    tick += ticks;
    return frame;
  });
}
