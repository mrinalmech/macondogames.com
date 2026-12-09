import type { StaticImageData } from "next/image";
import { describe, expect, it } from "vitest";
import {
  bigStarFirstFrame,
  bigStarFrames,
  smallStarFirstFrame,
  smallStarFrames,
} from "@/components/shared/chrome-letters/stars/frames";
import { logoShineFrames } from "@/components/home/hero/logo/frames";
import { timeline } from "./timeline";

const picture = (name: string) => ({ src: name, width: 1, height: 1 }) as StaticImageData;

describe("timeline", () => {
  it("starts each picture on the tick after the last one's hold", () => {
    const [a, b, c] = [picture("a"), picture("b"), picture("c")];

    expect(timeline([a, [b, 3], [c, 2], a])).toEqual([
      { src: a, tick: 0, ticks: 1 },
      { src: b, tick: 1, ticks: 3 },
      { src: c, tick: 4, ticks: 2 },
      { src: a, tick: 6, ticks: 1 },
    ]);
  });

  // The shine is a 2s loop at 24 frames a second (_motion.scss). The stars
  // are timed against it from their first frame.
  it("keeps the wordmark shine to its 48 ticks and the stars inside them", () => {
    const length = (frames: ReturnType<typeof timeline>) =>
      frames.reduce((total, frame) => total + frame.ticks, 0);

    expect(length(logoShineFrames)).toBe(48);
    expect(bigStarFirstFrame + length(bigStarFrames)).toBeLessThanOrEqual(48);
    expect(smallStarFirstFrame + length(smallStarFrames)).toBeLessThanOrEqual(48);
  });
});
