import type { StaticImageData } from "next/image";

// One frame's ink on a sprite sheet (scripts/shine-sheets.mts): where it sits
// on the sheet, and where it sat on the frame's canvas, in source pixels.
export type Tile = {
  x: number;
  y: number;
  width: number;
  height: number;
  left: number;
  top: number;
  canvasWidth: number;
  canvasHeight: number;
};

export type SpriteSheet = {
  picture: StaticImageData;
  // A frame with no ink has no tile.
  tiles: Readonly<Record<string, Tile | null>>;
};

const percent = (part: number, whole: number) => `${(part / whole) * 100}%`;

// The tile's window, placed on the canvas the frame was drawn on.
export function windowStyle(tile: Tile) {
  return {
    left: percent(tile.left, tile.canvasWidth),
    top: percent(tile.top, tile.canvasHeight),
    width: percent(tile.width, tile.canvasWidth),
    height: percent(tile.height, tile.canvasHeight),
  };
}

// The whole sheet inside that window, slid so the tile fills it.
export function sheetStyle(tile: Tile, picture: StaticImageData) {
  return {
    left: percent(-tile.x, tile.width),
    top: percent(-tile.y, tile.height),
    width: percent(picture.width, tile.width),
    height: percent(picture.height, tile.height),
  };
}

// The sheet paints wider than the canvas by the sheet's width over the
// canvas's, so the sizes written for the canvas grow by that much.
export function sheetSizes(canvasSizes: string, picture: StaticImageData, canvasWidth: number) {
  const scale = picture.width / canvasWidth;
  return canvasSizes
    .split(",")
    .map((entry) => {
      const match = /^\s*(\([^)]*\)\s+)?(.+?)\s*$/.exec(entry);
      if (!match) return entry;
      const [, media = "", width] = match;
      return `${media}calc(${width} * ${scale.toFixed(4)})`;
    })
    .join(", ");
}
