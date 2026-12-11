import { timeline } from "@/components/shared/held-frames/timeline";
import { starSheet } from "./star-sheet";

// Source frames 19-35 of the Global Steel shine. The first entry is frame 19.
export const bigStarFrames = timeline(starSheet, [
  ["bigstar1", 2],
  ["bigstar3", 2],
  ["bigstar5", 2],
  ["bigstar7", 3],
  ["bigstar10", 2],
  ["bigstar12", 2],
  ["bigstar14", 2],
  ["bigstar16", 2],
]);
export const bigStarFirstFrame = 19;

// Source frames 29-46. The first entry is frame 29.
export const smallStarFrames = timeline(starSheet, [
  ["smallstar1", 2],
  ["smallstar3", 2],
  ["smallstar5", 2],
  ["smallstar7", 3],
  ["smallstar10", 2],
  ["smallstar12", 2],
  ["smallstar14", 2],
  ["smallstar16", 2],
  "smallstar18",
]);
export const smallStarFirstFrame = 29;
