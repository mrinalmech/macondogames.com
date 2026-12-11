// Written by scripts/shine-sheets.mts from art/shine/stars. Do not edit.
import picture from "./stars.png";
import type { SpriteSheet } from "@/components/shared/held-frames/sprite-sheet";

// Each frame's tile on the sheet, and where its ink sits on the frame's
// canvas. A frame with no ink has no tile.
export const starSheet = {
  picture,
  tiles: {
    "bigstar1": { x: 415, y: 332, width: 37, height: 54, left: 51, top: 76, canvasWidth: 153, canvasHeight: 179 },
    "bigstar3": { x: 344, y: 187, width: 91, height: 102, left: 31, top: 44, canvasWidth: 153, canvasHeight: 179 },
    "bigstar5": { x: 307, y: 4, width: 117, height: 138, left: 21, top: 19, canvasWidth: 153, canvasHeight: 179 },
    "bigstar7": { x: 4, y: 4, width: 149, height: 175, left: 2, top: 2, canvasWidth: 153, canvasHeight: 179 },
    "bigstar10": { x: 161, y: 4, width: 138, height: 153, left: 9, top: 14, canvasWidth: 153, canvasHeight: 179 },
    "bigstar12": { x: 4, y: 187, width: 117, height: 137, left: 21, top: 20, canvasWidth: 153, canvasHeight: 179 },
    "bigstar14": { x: 4, y: 332, width: 88, height: 100, left: 31, top: 45, canvasWidth: 153, canvasHeight: 179 },
    "bigstar16": { x: 4, y: 440, width: 37, height: 54, left: 51, top: 76, canvasWidth: 153, canvasHeight: 179 },
    "smallstar1": { x: 49, y: 440, width: 26, height: 38, left: 36, top: 33, canvasWidth: 108, canvasHeight: 124 },
    "smallstar3": { x: 275, y: 332, width: 63, height: 71, left: 22, top: 22, canvasWidth: 108, canvasHeight: 124 },
    "smallstar5": { x: 100, y: 332, width: 80, height: 96, left: 16, top: 14, canvasWidth: 108, canvasHeight: 124 },
    "smallstar7": { x: 129, y: 187, width: 104, height: 120, left: 2, top: 2, canvasWidth: 108, canvasHeight: 124 },
    "smallstar10": { x: 241, y: 187, width: 95, height: 105, left: 8, top: 8, canvasWidth: 108, canvasHeight: 124 },
    "smallstar12": { x: 188, y: 332, width: 79, height: 94, left: 16, top: 14, canvasWidth: 108, canvasHeight: 124 },
    "smallstar14": { x: 346, y: 332, width: 61, height: 70, left: 22, top: 23, canvasWidth: 108, canvasHeight: 124 },
    "smallstar16": { x: 83, y: 440, width: 26, height: 37, left: 36, top: 33, canvasWidth: 108, canvasHeight: 124 },
    "smallstar18": { x: 117, y: 440, width: 11, height: 11, left: 44, top: 42, canvasWidth: 108, canvasHeight: 124 },
  },
} as const satisfies SpriteSheet;
