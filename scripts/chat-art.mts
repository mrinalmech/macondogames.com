// Builds the chat panel's pictures from the drawings in art/chat.
//
//   node scripts/chat-art.mts
//
// monitors.png is the portrait monitor hinged to a wide text monitor. The
// panel stacks them, so the portrait monitor is cut out without its hinges,
// and the text monitor is cut into pieces that let it grow to any height:
// corners and the decorated bottom keep their size, and the plain runs
// between them stretch. Its screen is cut out of the pieces, because the
// stylesheet paints the screen under them at whatever size the panel has.
//
// The portrait monitor is cut in two the same way: its screen, the green and
// its grid, and the frame with the screen cut out of it. The stylesheet stacks
// Janice and the screen's effects between the two, so the frame's own edge
// hides wherever they run under it.
//
// janice/ holds Janice's talking loop, frame by frame, as exported: every
// frame the same size, with the drawing in the same place. Each different
// frame goes once into a sprite sheet, whole, in a grid. talk-sheet.ts gets
// the grid and the order the loop plays the sheet in.
//
// The cuts here are in the drawing's pixels. panel.module.scss sizes the
// pieces from the same numbers, so change both together.
import { createHash } from "node:crypto";
import { readdir, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp, { type Sharp } from "sharp";

const art = path.resolve("art/chat");
// The portrait monitor and Janice are the chat's launcher, and the text
// monitor is the panel's.
const out = path.resolve("src/components/shared/chat/panel");
const portraitOut = path.resolve("src/components/shared/chat");
const webp = { quality: 90, alphaQuality: 100, effort: 6 } as const;

// The text monitor's edges, and where its corners end.
const x = { left: 622, cornerL: 740, cornerR: 1740, right: 1851 };
const y = { top: 42, cornerT: 140, cornerB: 350, bottom: 470 };
// The bottom keeps its trim and flourishes, with a plain run either side.
const base = { left: 760, right: 1722 };
// The screen inside the text monitor, corner by corner.
const screen = [
  [716, 90],
  [1756, 90],
  [1776, 114],
  [1776, 376],
  [1764, 388],
  [707, 388],
  [696, 377],
  [696, 114],
];

// The portrait monitor, short of its hinges.
const portrait = { left: 89, top: 0, width: 614 - 89, height: 497 };
// The hinges' knuckles sit on the portrait monitor's right rail. Each one
// is painted over row by row, blending from the clean rail just above it to
// the clean rail just below it, so the tone runs on with no step. The grain
// of a plain stretch of the rail from between them goes on top.
const rail = { left: 588, width: 614 - 588 };
const plainRail = { top: 182, height: 80 };
const knuckles = [
  { top: 72, height: 106 },
  { top: 266, height: 108 },
];
// Rows averaged on each side of a knuckle, so one stray stroke does not set
// the tone.
const anchorRows = 3;
// The portrait's screen is every pixel of its green reachable from this
// point (in the portrait's pixels) without crossing the frame. The frame's
// grey has a little green in it, so green here means clearly greener than
// red. The screen picture is this box of the portrait: the hole with two
// pixels to spare all round, which the frame covers. chat.module.scss places
// it from the same numbers.
const screenSeed = { x: 263, y: 200 };
const portraitScreen = { left: 62, top: 40, width: 403, height: 338 };
const isScreenGreen = (r: number, g: number, b: number) =>
  g - 1.5 * r >= -3 && g > b - 6;

// The frame she rests on, with her mouth closed.
const closedFrame = "Janice_TalkingPortrait_0007.png";
// Every frame with her lips closed. When she stops talking, the loop plays on
// to the next of these.
const closedLips = [
  "Janice_TalkingPortrait_0007.png",
  "Janice_TalkingPortrait_0021.png",
  "Janice_TalkingPortrait_0023.png",
  "Janice_TalkingPortrait_0033.png",
  "Janice_TalkingPortrait_0047.png",
];
// Sheet columns. A grid keeps the sheet narrow enough for the image
// optimizer to serve it sharp.
const sheetColumns = 6;

async function pieces() {
  const source = sharp(path.join(art, "monitors.png"));
  const { width, height } = await source.metadata();
  const points = screen.map(([px, py]) => `${px},${py}`).join(" ");
  const hole = Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><polygon points="${points}" fill="#000"/></svg>`,
  );
  const holed = await source
    .clone()
    .ensureAlpha()
    .composite([{ input: hole, blend: "dest-out" }])
    .png()
    .toBuffer();

  const cut = (
    name: string,
    left: number,
    top: number,
    right: number,
    bottom: number,
  ) =>
    sharp(holed)
      .extract({ left, top, width: right - left, height: bottom - top })
      .webp(webp)
      .toFile(path.join(out, `screen-${name}.webp`));

  await Promise.all([
    cut("tl", x.left, y.top, x.cornerL, y.cornerT),
    cut("t", x.cornerL, y.top, x.cornerR, y.cornerT),
    cut("tr", x.cornerR, y.top, x.right, y.cornerT),
    cut("l", x.left, y.cornerT, x.cornerL, y.cornerB),
    cut("r", x.cornerR, y.cornerT, x.right, y.cornerB),
    cut("bl", x.left, y.cornerB, x.cornerL, y.bottom),
    cut("bfl", x.cornerL, y.cornerB, base.left, y.bottom),
    cut("b", base.left, y.cornerB, base.right, y.bottom),
    cut("bfr", base.right, y.cornerB, x.cornerR, y.bottom),
    cut("br", x.cornerR, y.cornerB, x.right, y.bottom),
    portraitMonitor(source),
  ]);
}

async function portraitMonitor(source: Sharp) {
  const { data, info } = await source
    .clone()
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const index = (x: number, y: number) => (y * info.width + rail.left + x) * 4;

  // The mean of some rows of the rail, per column and channel.
  const mean = (top: number, rows: number) =>
    Array.from({ length: rail.width }, (_, x) =>
      [0, 1, 2, 3].map((c) => {
        let sum = 0;
        for (let y = top; y < top + rows; y++) sum += data[index(x, y) + c];
        return sum / rows;
      }),
    );
  const plain = mean(plainRail.top, plainRail.height);

  for (const knuckle of knuckles) {
    const above = mean(knuckle.top - anchorRows, anchorRows);
    const below = mean(knuckle.top + knuckle.height, anchorRows);
    for (let row = 0; row < knuckle.height; row++) {
      const t = (row + 1) / (knuckle.height + 1);
      const grain = plainRail.top + (row % plainRail.height);
      for (let x = 0; x < rail.width; x++) {
        for (let c = 0; c < 4; c++) {
          const tone = above[x][c] + (below[x][c] - above[x][c]) * t;
          const noise = c === 3 ? 0 : data[index(x, grain) + c] - plain[x][c];
          data[index(x, knuckle.top + row) + c] = Math.round(
            Math.min(255, Math.max(0, tone + noise)),
          );
        }
      }
    }
  }

  const whole = await sharp(data, {
    raw: { width: info.width, height: info.height, channels: 4 },
  })
    .extract(portrait)
    .raw()
    .toBuffer();
  const raw = {
    raw: {
      width: portrait.width,
      height: portrait.height,
      channels: 4 as const,
    },
  };

  await Promise.all([
    sharp(whole, raw)
      .extract(portraitScreen)
      .webp(webp)
      .toFile(path.join(portraitOut, "portrait-screen.webp")),
    sharp(cutScreen(whole), raw)
      .webp(webp)
      .toFile(path.join(portraitOut, "portrait-monitor.webp")),
  ]);
}

// The frame alone: the portrait with its screen made clear. The screen's
// green is flood-filled from screenSeed, and any speck inside it that is not
// green, such as a stray dark pixel, goes with it.
function cutScreen(whole: Buffer) {
  const { width, height } = portrait;
  const at = (x: number, y: number) => (y * width + x) * 4;
  const screen = new Uint8Array(width * height);
  const queue = [screenSeed.y * width + screenSeed.x];
  screen[queue[0]] = 1;
  while (queue.length) {
    const cell = queue.pop()!;
    const x = cell % width;
    const y = (cell - x) / width;
    for (const [nx, ny] of [
      [x + 1, y],
      [x - 1, y],
      [x, y + 1],
      [x, y - 1],
    ]) {
      if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
      const next = ny * width + nx;
      const i = at(nx, ny);
      if (screen[next] || !isScreenGreen(whole[i], whole[i + 1], whole[i + 2]))
        continue;
      screen[next] = 1;
      queue.push(next);
    }
  }

  // Everything the outside reaches without crossing the screen is frame. The
  // rest of the box is screen.
  const box = portraitScreen;
  const outside = new Uint8Array(width * height);
  const edge: number[] = [];
  for (let x = box.left; x < box.left + box.width; x++) {
    edge.push(box.top * width + x, (box.top + box.height - 1) * width + x);
  }
  for (let y = box.top; y < box.top + box.height; y++) {
    edge.push(y * width + box.left, y * width + box.left + box.width - 1);
  }
  for (const cell of edge) {
    if (screen[cell])
      throw new Error("The portrait's screen reaches the edge of its box");
    outside[cell] = 1;
  }
  while (edge.length) {
    const cell = edge.pop()!;
    const x = cell % width;
    const y = (cell - x) / width;
    for (const [nx, ny] of [
      [x + 1, y],
      [x - 1, y],
      [x, y + 1],
      [x, y - 1],
    ]) {
      if (
        nx < box.left ||
        ny < box.top ||
        nx >= box.left + box.width ||
        ny >= box.top + box.height
      )
        continue;
      const next = ny * width + nx;
      if (outside[next] || screen[next]) continue;
      outside[next] = 1;
      edge.push(next);
    }
  }

  const frame = Buffer.from(whole);
  for (let y = box.top; y < box.top + box.height; y++) {
    for (let x = box.left; x < box.left + box.width; x++) {
      if (!outside[y * width + x]) frame[at(x, y) + 3] = 0;
    }
  }
  return frame;
}

async function sprite() {
  const dir = path.join(art, "janice");
  const names = (await readdir(dir))
    .filter((name) => name.endsWith(".png"))
    .sort();
  const frames = await Promise.all(
    names.map(async (name) => {
      const { data, info } = await sharp(path.join(dir, name))
        .ensureAlpha()
        .raw()
        .toBuffer({ resolveWithObject: true });
      return {
        name,
        data,
        info,
        hash: createHash("sha1").update(data).digest("hex"),
      };
    }),
  );
  const { width, height } = frames[0].info;
  for (const frame of frames) {
    if (frame.info.width !== width || frame.info.height !== height) {
      throw new Error(`${frame.name} is not ${width}×${height}`);
    }
  }

  // Each different drawing once, in the order it first plays.
  const tiles: (typeof frames)[number][] = [];
  const tileOf = new Map<string, number>();
  for (const frame of frames) {
    if (!tileOf.has(frame.hash)) {
      tileOf.set(frame.hash, tiles.length);
      tiles.push(frame);
    }
  }
  const loop = frames.map((frame) => tileOf.get(frame.hash)!);
  const closed = frames.find((frame) => frame.name === closedFrame);
  if (!closed) throw new Error(`${closedFrame} is missing`);
  const closedTiles = closedLips.map((name) => {
    const frame = frames.find((each) => each.name === name);
    if (!frame) throw new Error(`${name} is missing`);
    return tileOf.get(frame.hash)!;
  });
  const rows = Math.ceil(tiles.length / sheetColumns);

  await sharp({
    create: {
      width: width * sheetColumns,
      height: height * rows,
      channels: 4,
      background: { r: 0, g: 0, b: 0, alpha: 0 },
    },
  })
    .composite(
      tiles.map((tile, index) => ({
        input: tile.data,
        raw: { width, height, channels: 4 as const },
        left: (index % sheetColumns) * width,
        top: Math.floor(index / sheetColumns) * height,
      })),
    )
    .webp(webp)
    .toFile(path.join(portraitOut, "janice.webp"));

  await writeFile(
    path.join(portraitOut, "talk-sheet.ts"),
    `// Written by scripts/chat-art.mts from art/chat/janice. Do not edit.

// The sprite sheet's grid, in frames.
export const sheetColumns = ${sheetColumns};
export const sheetRows = ${rows};
// The frame she rests on, with her mouth closed.
export const closedTile = ${tileOf.get(closed.hash)};
// Every frame with her lips closed.
export const closedTiles = [${[...new Set(closedTiles)].join(", ")}];
// The talking loop, frame by frame, as tiles of the sheet.
export const talkLoop = [${loop.join(", ")}];
`,
  );
}

await Promise.all([pieces(), sprite()]);
console.log("Chat art written to", path.relative(process.cwd(), portraitOut));
