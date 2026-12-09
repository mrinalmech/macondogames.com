import type { PortableTextBlock } from "@portabletext/types";
import { channels } from "@/components/contact/channels/channels";
import { topics } from "@/components/contact/contact-form/fields";
import { facts } from "@/components/press/factsheet/factsheet";
import { downloads } from "@/components/press/kit/assets";
import { description, featureList, studio } from "@/lib/game-copy";
import { site, socialLinks } from "@/lib/site";
import { postText } from "./post-text";

// Everything Janice knows: the site's pages and every blog post, as one
// block of text. It goes into each request after her instructions, and the
// API caches it, so it must come out the same, byte for byte, until a post
// or a page changes. Nothing here may depend on the time or the visitor.

export type CorpusPost = {
  title: string;
  slug: string;
  publishedAt: string;
  excerpt: string | null;
  postedBy: string | null;
  body: PortableTextBlock[] | null;
};

function section(title: string, lines: string[]) {
  return [`# ${title}`, ...lines].join("\n");
}

function day(iso: string) {
  return iso.slice(0, 10);
}

function pages() {
  return [
    section("The studio", [
      `${site.name} (${site.url}). ${site.description}`,
      ...studio,
      `Email: ${site.email}`,
      `Profiles: ${socialLinks.map((link) => `${link.label} ${link.href}`).join(", ")}`,
    ]),
    section(site.featuredGame.title, [
      description,
      "Features:",
      ...featureList.map((feature) => `- ${feature}`),
      `Steam page, where it can be wishlisted: ${site.featuredGame.steamUrl}`,
    ]),
    section("Factsheet (/press)", facts.map((fact) => `- ${fact.label}: ${fact.value}`)),
    section("Pages on this site", [
      "- / (home): the game's trailer monitor, its features, the Steam widget, the latest blog posts, and the studio news sign-up, headed Mission briefings.",
      `- /press: the press kit. The factsheet, description, features, and studio background, with screenshots (${downloads.screenshots.href}) and logos (${downloads.logos.href}) to download as zip files.`,
      "- /blog: devlogs and posts from the studio, newest first.",
      `- /contact: a contact form. Topics: ${topics.map((topic) => topic.label).join(", ")}. Also ${channels.map((channel) => `${channel.label}: ${channel.value}`).join(", ")}.`,
      "- /privacy: the privacy policy.",
    ]),
    section("Studio news", [
      "Studio news (the home page calls it Mission briefings). Visitors can sign up on the home page, or tick the box on the contact form, for devlogs, playtests, and launch news for Global Steel, a few times a year. Signing up sends a confirmation email first.",
    ]),
  ];
}

// "Posted by" names who published the post, as the blog shows it. The writer
// may be someone else, credited in the post's text.
function post(entry: CorpusPost) {
  const byline = [
    `Published ${day(entry.publishedAt)}`,
    entry.postedBy && `posted by ${entry.postedBy}`,
  ]
    .filter(Boolean)
    .join(", ");
  const summary = entry.excerpt?.trim();

  return [
    `## ${entry.title}`,
    `/blog/${entry.slug}. ${byline}.`,
    ...(summary ? [`Summary: ${summary}`] : []),
    postText(entry.body),
  ].join("\n");
}

// Posts come newest first, as the blog lists them.
export function buildCorpus(posts: CorpusPost[]) {
  const ordered = [...posts].sort(
    (a, b) => b.publishedAt.localeCompare(a.publishedAt) || a.slug.localeCompare(b.slug),
  );

  return [
    ...pages(),
    section(
      `Blog posts (${ordered.length}, newest first)`,
      ordered.length > 0 ? ordered.map(post) : ["No posts yet."],
    ),
  ].join("\n\n");
}
