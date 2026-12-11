import type { SpriteSheet, Tile } from "./sprite-sheet";

// An animation's frames, one tick each at the strip's frame rate, named by
// their file in art/shine. A frame held longer is written [name, ticks] and
// still drawn once. The keyframes in _motion.scss (frame-hold) go up to three
// ticks.
export type Ticks = 1 | 2 | 3;
export type FrameEntry<Name extends string> = Name | readonly [Name, Ticks];

export type HeldFrame = {
  // The frame's ink on the sheet. A blank frame has none and draws nothing,
  // but still takes its ticks.
  tile: Tile | null;
  // The tick the frame shows on, counted from the strip's first.
  tick: number;
  ticks: Ticks;
};

export function timeline<Sheet extends SpriteSheet>(
  sheet: Sheet,
  entries: readonly FrameEntry<keyof Sheet["tiles"] & string>[],
): HeldFrame[] {
  let tick = 0;
  return entries.map((entry) => {
    const [name, ticks] = typeof entry === "string" ? [entry, 1 as const] : entry;
    const frame = { tile: sheet.tiles[name], tick, ticks };
    tick += ticks;
    return frame;
  });
}
