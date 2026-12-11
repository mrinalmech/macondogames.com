import { timeline } from "@/components/shared/held-frames/timeline";
import { logoShineSheet } from "./shine-sheet";

// One tick per 24fps step, named by frame in art/shine/logo. [frame, ticks]
// holds a frame (timeline.ts). Frame 0 is blank.
export const logoShineFrames = timeline(logoShineSheet, [
  "0",
  ["1", 2],
  ["3", 2],
  ["5", 2],
  ["7", 2],
  ["9", 2],
  ["11", 2],
  ["13", 2],
  ["15", 2],
  ["0", 2],
  ["19", 2],
  ["21", 2],
  ["23", 2],
  ["25", 3],
  "28",
  "29",
  "30",
  "31",
  "32",
  "33",
  "34",
  "35",
  "36",
  "37",
  ["38", 2],
  ["40", 2],
  ["42", 2],
  ["44", 2],
  "46",
  "0",
]);
