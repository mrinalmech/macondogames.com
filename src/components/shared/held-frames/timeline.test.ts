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

const tile = (x: number) => ({
  x,
  y: 0,
  width: 1,
  height: 1,
  left: 0,
  top: 0,
  canvasWidth: 1,
  canvasHeight: 1,
});
const sheet = {
  picture: { src: "sheet.png", width: 3, height: 1 } as StaticImageData,
  tiles: { a: tile(0), b: tile(1), c: tile(2), blank: null },
};

describe("timeline", () => {
  it("starts each frame on the tick after the last one's hold", () => {
    const { a, b, c } = sheet.tiles;

    expect(timeline(sheet, ["a", ["b", 3], ["c", 2], "a"])).toEqual([
      { tile: a, tick: 0, ticks: 1 },
      { tile: b, tick: 1, ticks: 3 },
      { tile: c, tick: 4, ticks: 2 },
      { tile: a, tick: 6, ticks: 1 },
    ]);
  });

  // A blank frame draws nothing, but the frames after it keep their ticks.
  it("keeps a blank frame's ticks", () => {
    expect(timeline(sheet, [["blank", 2], "a"])).toEqual([
      { tile: null, tick: 0, ticks: 2 },
      { tile: sheet.tiles.a, tick: 2, ticks: 1 },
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
