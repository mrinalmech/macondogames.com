import type { StaticImageData } from "next/image";
import sharp from "sharp";
import { describe, expect, it } from "vitest";
import { logoShineSheet } from "@/components/home/hero/logo/shine-sheet";
import { starSheet } from "@/components/shared/chrome-letters/stars/star-sheet";
import { type SpriteSheet, type Tile, sheetSizes, sheetStyle, windowStyle } from "./sprite-sheet";

const picture = { src: "sheet.png", width: 2000, height: 1000 } as StaticImageData;

describe("sheetSizes", () => {
  // The sheet is twice the canvas's width, so it paints twice as wide.
  it("scales every width the canvas paints at", () => {
    expect(sheetSizes("(min-width: 771px) 525px, calc(73.3vw - 40px), 120px", picture, 1000)).toBe(
      "(min-width: 771px) calc(525px * 2.0000), calc(calc(73.3vw - 40px) * 2.0000), calc(120px * 2.0000)",
    );
  });
});

describe("a tile's window", () => {
  const tile: Tile = {
    x: 500,
    y: 250,
    width: 100,
    height: 50,
    left: 200,
    top: 100,
    canvasWidth: 1000,
    canvasHeight: 500,
  };

  it("sits where the ink sat on its canvas", () => {
    expect(windowStyle(tile)).toEqual({ left: "20%", top: "20%", width: "10%", height: "10%" });
  });

  it("slides the sheet so the tile fills it", () => {
    expect(sheetStyle(tile, picture)).toEqual({
      left: "-500%",
      top: "-500%",
      width: "2000%",
      height: "2000%",
    });
  });
});

// The sheets are written by scripts/shine-sheets.mts. A tile off its sheet, or
// over another, would draw part of the wrong frame.
// Vitest imports a picture as its address, so the sizes come from the file.
describe.each([
  ["logo shine", logoShineSheet, "src/components/home/hero/logo/shine.png"],
  ["stars", starSheet, "src/components/shared/chrome-letters/stars/stars.png"],
] as [string, SpriteSheet, string][])("the %s sheet", (_, sheet, file) => {
  const tiles = Object.values(sheet.tiles).filter((tile): tile is Tile => tile !== null);

  it("keeps every tile on the sheet and on its canvas", async () => {
    const { width = 0, height = 0 } = await sharp(file).metadata();
    for (const tile of tiles) {
      expect(tile.x + tile.width).toBeLessThanOrEqual(width);
      expect(tile.y + tile.height).toBeLessThanOrEqual(height);
      expect(tile.left + tile.width).toBeLessThanOrEqual(tile.canvasWidth);
      expect(tile.top + tile.height).toBeLessThanOrEqual(tile.canvasHeight);
    }
  });

  it("keeps the tiles apart", () => {
    for (const [index, a] of tiles.entries()) {
      for (const b of tiles.slice(index + 1)) {
        const apart =
          a.x + a.width <= b.x ||
          b.x + b.width <= a.x ||
          a.y + a.height <= b.y ||
          b.y + b.height <= a.y;
        expect(apart).toBe(true);
      }
    }
  });
});
