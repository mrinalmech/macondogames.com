// Builds the picture a link to the site shows when it is shared on Discord, X,
// Steam, or anywhere else that reads Open Graph tags.
//
//   node scripts/share-image.mts
//
// It is a press screenshot of Global Steel cut to 1200 by 630, the size every
// network crops to, with the game's logo over it. A blog post shares its own
// cover instead. The output sits in the (site) route group, so Next adds it to
// every page there. Run this again after the press art changes.
import sharp from "sharp";

const width = 1200;
const height = 630;
const logoWidth = 760;

const shot = "public/press/global-steel-command.png";
const logo = "public/press/game-logo.png";
const out = "src/app/(site)/opengraph-image.jpg";

// Darkens the middle of the picture, where the logo sits, so it reads over
// the busy screenshot.
const shade = Buffer.from(
  `<svg width="${width}" height="${height}">
    <defs>
      <radialGradient id="g" cx="50%" cy="50%" r="60%">
        <stop offset="0" stop-color="#000" stop-opacity="0.55"/>
        <stop offset="1" stop-color="#000" stop-opacity="0.1"/>
      </radialGradient>
    </defs>
    <rect width="100%" height="100%" fill="url(#g)"/>
  </svg>`,
);

const logoImage = await sharp(logo).resize({ width: logoWidth }).toBuffer();
const { height: logoHeight = 0 } = await sharp(logoImage).metadata();

await sharp(shot)
  .resize(width, height, { fit: "cover", position: "centre" })
  .composite([
    { input: shade },
    {
      input: logoImage,
      left: Math.round((width - logoWidth) / 2),
      top: Math.round((height - logoHeight) / 2),
    },
  ])
  .jpeg({ quality: 85, mozjpeg: true })
  .toFile(out);

console.log(`Wrote ${out}`);
