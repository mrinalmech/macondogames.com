// Builds the sprite sheets for the Global Steel shine from the frames in
// art/shine.
//
//   node scripts/shine-sheets.mts
//
// art/shine/logo holds the wordmark's shine and art/shine/stars the chrome
// titles' sparkles, frame by frame, as exported: each frame a whole canvas
// with the drawing in place. Each animation was one picture per frame, which
// cost a request per frame on every page. Each folder becomes one sheet.
//
// Every frame is trimmed to its ink, so the sheet holds only drawn pixels,
// and packed in shelves with a clear gutter around it, so a resized sheet
// does not bleed one tile into the next. A frame with no ink gets no tile.
// The tile map records where each frame's ink sat on its canvas, so
// held-frames.tsx puts it back in the same place. The frames' timing stays in
// each animation's frames.ts, which names the frames by file.
import { readdir, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

const art = path.resolve("art/shine");
// Clear pixels around each tile. The optimizer shrinks the logo's sheet to
// about a quarter, so two source pixels become half a pixel at worst.
const gutter = 4;

const sheets = [
  {
    from: "logo",
    to: "src/components/home/hero/logo",
    picture: "shine.png",
    module: "shine-sheet.ts",
    name: "logoShineSheet",
  },
  {
    from: "stars",
    to: "src/components/shared/chrome-letters/stars",
    picture: "stars.png",
    module: "star-sheet.ts",
    name: "starSheet",
  },
];

type Ink = {
  name: string;
  data: Buffer;
  width: number;
  height: number;
  // Where the ink starts on the frame's canvas, and the canvas.
  left: number;
  top: number;
  canvasWidth: number;
  canvasHeight: number;
};

async function readInk(file: string): Promise<Ink | null> {
  const name = path.basename(file, ".png");
  const { data, info } = await sharp(file)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const { width, height } = info;
  let x0 = width;
  let y0 = height;
  let x1 = -1;
  let y1 = -1;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (data[(y * width + x) * 4 + 3] === 0) continue;
      x0 = Math.min(x0, x);
      x1 = Math.max(x1, x);
      y0 = Math.min(y0, y);
      y1 = Math.max(y1, y);
    }
  }
  if (x1 < 0) return null;

  const inkWidth = x1 - x0 + 1;
  const inkHeight = y1 - y0 + 1;
  const ink = await sharp(data, { raw: { width, height, channels: 4 } })
    .extract({ left: x0, top: y0, width: inkWidth, height: inkHeight })
    .raw()
    .toBuffer();
  return {
    name,
    data: ink,
    width: inkWidth,
    height: inkHeight,
    left: x0,
    top: y0,
    canvasWidth: width,
    canvasHeight: height,
  };
}

// Tallest first, left to right, a new shelf when a row is full. The row is
// as wide as a square of the same area, or the widest tile.
function pack(inks: Ink[]) {
  const cell = (size: number) => size + gutter * 2;
  const area = inks.reduce((sum, ink) => sum + cell(ink.width) * cell(ink.height), 0);
  const rowWidth = Math.max(
    Math.ceil(Math.sqrt(area) * 1.1),
    ...inks.map((ink) => cell(ink.width)),
  );
  const sorted = [...inks].sort((a, b) => b.height - a.height || b.width - a.width);
  const placed: { ink: Ink; x: number; y: number }[] = [];
  let x = 0;
  let y = 0;
  let shelf = 0;
  let width = 0;
  for (const ink of sorted) {
    if (x + cell(ink.width) > rowWidth) {
      x = 0;
      y += shelf;
      shelf = 0;
    }
    placed.push({ ink, x: x + gutter, y: y + gutter });
    x += cell(ink.width);
    width = Math.max(width, x);
    shelf = Math.max(shelf, cell(ink.height));
  }
  return { placed, width, height: y + shelf };
}

for (const sheet of sheets) {
  const dir = path.join(art, sheet.from);
  const files = (await readdir(dir)).filter((file) => file.endsWith(".png")).sort();
  const read = await Promise.all(files.map((file) => readInk(path.join(dir, file))));
  const blank = files
    .filter((_, index) => read[index] === null)
    .map((file) => path.basename(file, ".png"));
  const inks = read.filter((ink): ink is Ink => ink !== null);
  const { placed, width, height } = pack(inks);

  await sharp({
    create: { width, height, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } },
  })
    .composite(
      placed.map(({ ink, x, y }) => ({
        input: ink.data,
        raw: { width: ink.width, height: ink.height, channels: 4 as const },
        left: x,
        top: y,
      })),
    )
    .png({ compressionLevel: 9 })
    .toFile(path.join(sheet.to, sheet.picture));

  const byName = [...placed].sort((a, b) =>
    a.ink.name.localeCompare(b.ink.name, "en", { numeric: true }),
  );
  const tiles = [
    ...byName.map(
      ({ ink, x, y }) =>
        `    ${JSON.stringify(ink.name)}: { x: ${x}, y: ${y}, width: ${ink.width}, height: ${ink.height}, left: ${ink.left}, top: ${ink.top}, canvasWidth: ${ink.canvasWidth}, canvasHeight: ${ink.canvasHeight} },`,
    ),
    ...blank.map((name) => `    ${JSON.stringify(name)}: null,`),
  ];

  await writeFile(
    path.join(sheet.to, sheet.module),
    `// Written by scripts/shine-sheets.mts from art/shine/${sheet.from}. Do not edit.
import picture from "./${sheet.picture}";
import type { SpriteSheet } from "@/components/shared/held-frames/sprite-sheet";

// Each frame's tile on the sheet, and where its ink sits on the frame's
// canvas. A frame with no ink has no tile.
export const ${sheet.name} = {
  picture,
  tiles: {
${tiles.join("\n")}
  },
} as const satisfies SpriteSheet;
`,
  );

  console.log(
    `${sheet.from}: ${inks.length} tiles, ${blank.length} blank, ${width}×${height}`,
  );
}
