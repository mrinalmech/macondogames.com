// Written by scripts/shine-sheets.mts from art/shine/logo. Do not edit.
import picture from "./shine.png";
import type { SpriteSheet } from "@/components/shared/held-frames/sprite-sheet";

// Each frame's tile on the sheet, and where its ink sits on the frame's
// canvas. A frame with no ink has no tile.
export const logoShineSheet = {
  picture,
  tiles: {
    "1": { x: 461, y: 2095, width: 234, height: 164, left: 103, top: 111, canvasWidth: 1024, canvasHeight: 576 },
    "3": { x: 1736, y: 1754, width: 330, height: 276, left: 114, top: 111, canvasWidth: 1024, canvasHeight: 576 },
    "5": { x: 4, y: 1754, width: 390, height: 333, left: 169, top: 109, canvasWidth: 1024, canvasHeight: 576 },
    "7": { x: 1517, y: 1338, width: 481, height: 333, left: 213, top: 109, canvasWidth: 1024, canvasHeight: 576 },
    "9": { x: 402, y: 1754, width: 465, height: 332, left: 343, top: 110, canvasWidth: 1024, canvasHeight: 576 },
    "11": { x: 875, y: 1754, width: 456, height: 331, left: 431, top: 111, canvasWidth: 1024, canvasHeight: 576 },
    "13": { x: 1339, y: 1754, width: 389, height: 331, left: 508, top: 111, canvasWidth: 1024, canvasHeight: 576 },
    "15": { x: 4, y: 2095, width: 291, height: 243, left: 643, top: 199, canvasWidth: 1024, canvasHeight: 576 },
    "19": { x: 1456, y: 2095, width: 38, height: 54, left: 853, top: 87, canvasWidth: 1024, canvasHeight: 576 },
    "21": { x: 1199, y: 2095, width: 91, height: 105, left: 834, top: 52, canvasWidth: 1024, canvasHeight: 576 },
    "23": { x: 854, y: 2095, width: 117, height: 139, left: 824, top: 29, canvasWidth: 1024, canvasHeight: 576 },
    "25": { x: 303, y: 2095, width: 150, height: 176, left: 804, top: 13, canvasWidth: 1024, canvasHeight: 576 },
    "28": { x: 703, y: 2095, width: 143, height: 160, left: 811, top: 22, canvasWidth: 1024, canvasHeight: 576 },
    "29": { x: 4, y: 462, width: 790, height: 434, left: 164, top: 22, canvasWidth: 1024, canvasHeight: 576 },
    "30": { x: 4, y: 904, width: 777, height: 426, left: 164, top: 30, canvasWidth: 1024, canvasHeight: 576 },
    "31": { x: 4, y: 4, width: 791, height: 450, left: 150, top: 30, canvasWidth: 1024, canvasHeight: 576 },
    "32": { x: 802, y: 462, width: 775, height: 428, left: 150, top: 52, canvasWidth: 1024, canvasHeight: 576 },
    "33": { x: 803, y: 4, width: 781, height: 443, left: 144, top: 52, canvasWidth: 1024, canvasHeight: 576 },
    "34": { x: 4, y: 1338, width: 747, height: 408, left: 144, top: 87, canvasWidth: 1024, canvasHeight: 576 },
    "35": { x: 789, y: 904, width: 761, height: 420, left: 130, top: 87, canvasWidth: 1024, canvasHeight: 576 },
    "36": { x: 759, y: 1338, width: 750, height: 395, left: 130, top: 112, canvasWidth: 1024, canvasHeight: 576 },
    "37": { x: 979, y: 2095, width: 104, height: 121, left: 130, top: 386, canvasWidth: 1024, canvasHeight: 576 },
    "38": { x: 1091, y: 2095, width: 100, height: 111, left: 135, top: 390, canvasWidth: 1024, canvasHeight: 576 },
    "40": { x: 1298, y: 2095, width: 79, height: 94, left: 144, top: 399, canvasWidth: 1024, canvasHeight: 576 },
    "42": { x: 1385, y: 2095, width: 63, height: 73, left: 150, top: 407, canvasWidth: 1024, canvasHeight: 576 },
    "44": { x: 1502, y: 2095, width: 26, height: 37, left: 164, top: 418, canvasWidth: 1024, canvasHeight: 576 },
    "46": { x: 1536, y: 2095, width: 11, height: 11, left: 172, top: 427, canvasWidth: 1024, canvasHeight: 576 },
    "0": null,
  },
} as const satisfies SpriteSheet;
