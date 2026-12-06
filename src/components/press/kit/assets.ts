import type { StaticImageData } from "next/image";
// Imported, not only linked, so the build gives each a blurred preview. The
// links and the zip still serve the original files from public/press.
import castle from "../../../../public/press/global-steel-castle.png";
import command from "../../../../public/press/global-steel-command.png";
import hallGuards from "../../../../public/press/global-steel-hall-guards.png";
import stainedGlass from "../../../../public/press/global-steel-stained-glass.png";
import wasteland from "../../../../public/press/global-steel-wasteland.png";

export const shots: { src: string; image: StaticImageData; alt: string }[] = [
  {
    src: "/press/global-steel-command.png",
    image: command,
    alt: "Three operators at a world-map console inside a circular command room.",
  },
  {
    src: "/press/global-steel-wasteland.png",
    image: wasteland,
    alt: "A blue-suited hero with energy rings standing in a wasteland between soldiers and a tank.",
  },
  {
    src: "/press/global-steel-hall-guards.png",
    image: hallGuards,
    alt: "A blue-suited runner crossing a candlelit hall toward two sword-wielding guards.",
  },
  {
    src: "/press/global-steel-stained-glass.png",
    image: stainedGlass,
    alt: "A blue-suited hero facing a winged, flaming figure in a ruined hall of stained glass.",
  },
  {
    src: "/press/global-steel-castle.png",
    image: castle,
    alt: "A blue-suited hero on a ruined road, with a radio message that the castle is just up ahead.",
  },
];

export const companyLogo = {
  src: "/press/company-logo.png",
  label: "Macondo Games logo, PNG",
  width: 567,
  height: 567,
};

export const gameLogo = {
  src: "/press/game-logo.png",
  label: "Global Steel logo, PNG",
  width: 1610,
  height: 752,
};

export const downloads = {
  screenshots: {
    href: "/press/download/screenshots",
    filename: "global-steel-screenshots.zip",
    label: "Download screenshots",
    files: shots.map((shot) => shot.src),
  },
  logos: {
    href: "/press/download/logos",
    filename: "press-logos.zip",
    label: "Download logos",
    files: [companyLogo.src, gameLogo.src],
  },
} as const;
