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
// janice/ holds the talking frames as drawn, some of them repeated. Each
// different frame goes once into a sprite sheet, the closed mouth first.
//
// The cuts here are in the drawing's pixels. panel.module.scss sizes the
// pieces from the same numbers, so change both together.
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

// Frames by their file name. 08 has the mouth closed. The others are the
// different mouth shapes, in the order drawn. talkLoop in chat.tsx plays the
// drawn sequence by these places on the sheet, so change both together.
const closed = "08";
const talking = ["01", "02", "04", "06", "10", "12", "14", "16", "17", "18"];
// Every frame's figure fits in this box of the 318px drawings.
const face = { left: 69, top: 33, width: 177, height: 202 };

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

  const cut = (name: string, left: number, top: number, right: number, bottom: number) =>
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
          data[index(x, knuckle.top + row) + c] = Math.round(Math.min(255, Math.max(0, tone + noise)));
        }
      }
    }
  }

  await sharp(data, { raw: { width: info.width, height: info.height, channels: 4 } })
    .extract(portrait)
    .webp(webp)
    .toFile(path.join(portraitOut, "portrait-monitor.webp"));
}

async function sprite() {
  const frames = [closed, ...talking];
  const tiles = await Promise.all(
    frames.map((name) =>
      sharp(path.join(art, "janice", `${name}.png`)).extract(face).png().toBuffer(),
    ),
  );

  await sharp({
    create: {
      width: face.width * frames.length,
      height: face.height,
      channels: 4,
      background: { r: 0, g: 0, b: 0, alpha: 0 },
    },
  })
    .composite(tiles.map((input, index) => ({ input, left: index * face.width, top: 0 })))
    .webp(webp)
    .toFile(path.join(portraitOut, "janice.webp"));
}

await Promise.all([pieces(), sprite()]);
console.log("Chat art written to", path.relative(process.cwd(), portraitOut));
