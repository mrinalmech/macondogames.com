const featuredGame = {
  title: "Global Steel",
  description: "Global Steel is a 2D run-and-gun platformer inspired by 1980s cartoons and arcade shooters.",
  steamUrl: "https://store.steampowered.com/app/1073970/",
} as const;

const studio = "Macondo Games is an independent game studio in India.";

export const site = {
  name: "Macondo Games",
  // The name as one word, as the address and the studio's handles write it.
  // Search engines read it, so a search for it finds the studio.
  alternateName: "macondogames",
  legalName: "Macondo Games Private Limited",
  founded: "2015",
  tagline: "Purveyors of the finest gaming wares",
  url: "https://macondogames.com",
  // The one address the site shows. press@ is an alias of the same mailbox.
  email: "info@macondogames.com",
  studio,
  description: `${studio} ${featuredGame.description}`,
  featuredGame,
} as const;

// The studio's profiles, in the footer's order. The footer gives each its
// icon, and the structured data lists them as the studio's sameAs.
export const socialLinks = [
  { href: site.featuredGame.steamUrl, label: "Steam" },
  { href: "https://bsky.app/profile/macondogames.com", label: "Bluesky" },
  { href: "https://www.instagram.com/macondogames_in", label: "Instagram" },
  { href: "https://www.youtube.com/channel/UCfYKziK0Ll8UZ9AiMTZT9DA", label: "YouTube" },
  { href: "https://discord.gg/qVBvuy7Ny3", label: "Discord" },
] as const;

export const navLinks = [
  { href: "/", label: "Home" },
  { href: "/press", label: "Press" },
  { href: "/blog", label: "Blog" },
  { href: "/contact", label: "Contact" },
  { href: "/privacy", label: "Privacy" },
] as const;

export const headerNavLinks = navLinks.filter(
  (link) => link.href !== "/" && link.href !== "/privacy",
);

export function isCurrentPage(pathname: string, href: string) {
  if (href === "/") return pathname === "/";
  return pathname.startsWith(href);
}
