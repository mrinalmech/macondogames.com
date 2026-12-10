import { channels } from "@/components/contact/channels/channels";
import { facts } from "@/components/press/factsheet/factsheet";
import { downloads } from "@/components/press/kit/assets";
import type { CorpusPost } from "@/lib/chat/corpus";
import { postText } from "@/lib/chat/post-text";
import { description, featureList, studio } from "@/lib/game-copy";
import { site } from "@/lib/site";

// /llms.txt and /llms-full.txt, the plain Markdown summary of the site that
// llmstxt.org proposes for AI tools: a title, a one-line summary, and lists
// of links. They say what the pages say, from the same copy (site.ts,
// game-copy.ts, the press kit), so a fact changes everywhere at once.
// Nothing here may depend on the time or the visitor: both are prerendered
// and cached until a Studio publish.

function url(path: string) {
  return new URL(path, site.url).href;
}

function postUrl(post: CorpusPost) {
  return url(`/blog/${post.slug}`);
}

// Newest first, as the blog lists them.
function newestFirst(posts: CorpusPost[]) {
  return [...posts].sort(
    (a, b) => b.publishedAt.localeCompare(a.publishedAt) || a.slug.localeCompare(b.slug),
  );
}

function oneLine(text: string | null | undefined) {
  return text?.replace(/\s+/g, " ").trim() ?? "";
}

function link(title: string, href: string, note?: string | null) {
  const said = oneLine(note);
  return `- [${title}](${href})${said ? `: ${said}` : ""}`;
}

function intro() {
  return [
    `# ${site.name}`,
    `> ${site.description}`,
    [...studio, `${description} It can be wishlisted on Steam: ${site.featuredGame.steamUrl}`].join(" "),
  ];
}

function pageLinks() {
  return [
    link("Home", url("/"), `${site.featuredGame.title}'s trailer, its features, its Steam page, and the studio's latest posts.`),
    link("Press kit", url("/press"), "The factsheet, description, features, and studio background, with screenshots and logos to download."),
    link("Blog", url("/blog"), "Devlogs and posts from the studio, newest first."),
    link("Contact", url("/contact"), `A contact form for press, business, and players. Email: ${site.email}.`),
  ];
}

export function buildLlmsTxt(posts: CorpusPost[]) {
  const ordered = newestFirst(posts);

  return [
    ...intro(),
    "## Pages",
    pageLinks().join("\n"),
    "## Blog posts",
    ordered.length > 0
      ? ordered.map((post) => link(post.title, postUrl(post), post.excerpt)).join("\n")
      : "No posts yet.",
    "## Optional",
    [
      link("Full text", url("/llms-full.txt"), "The facts on every page and the full text of every blog post, in one file."),
      link("Steam page", site.featuredGame.steamUrl, `Where ${site.featuredGame.title} can be wishlisted.`),
      link("Privacy policy", url("/privacy")),
    ].join("\n"),
  ].join("\n\n") + "\n";
}

// A post's own headings sit under its title, which is a level-three heading.
function postSection(post: CorpusPost) {
  const byline = [`Published ${post.publishedAt.slice(0, 10)}`, post.postedBy && `posted by ${post.postedBy}`]
    .filter(Boolean)
    .join(", ");
  const summary = oneLine(post.excerpt);
  const body = postText(post.body).replace(/^(#{2,3}) /gm, "##$1 ");

  return [
    `### ${post.title}`,
    `${postUrl(post)}. ${byline}.`,
    ...(summary ? [`Summary: ${summary}`] : []),
    ...(body ? [body] : []),
  ].join("\n\n");
}

export function buildLlmsFull(posts: CorpusPost[]) {
  const ordered = newestFirst(posts);

  return [
    ...intro(),
    "## Pages",
    pageLinks().join("\n"),
    `## ${site.featuredGame.title}`,
    [description, "", "Features:", ...featureList.map((feature) => `- ${feature}`)].join("\n"),
    "## Factsheet",
    facts.map((fact) => `- ${fact.label}: ${fact.value}`).join("\n"),
    "## Press downloads",
    [
      link("Screenshots", url(downloads.screenshots.href), "A zip of the game's screenshots."),
      link("Logos", url(downloads.logos.href), "A zip of the studio's and the game's logos."),
    ].join("\n"),
    "## Contact",
    channels
      .map((channel) =>
        channel.href.startsWith("mailto:")
          ? `- ${channel.label}: ${channel.value}`
          : `- ${channel.label}: [${channel.value}](${channel.href})`,
      )
      .join("\n"),
    `## Blog posts (${ordered.length}, newest first)`,
    ...(ordered.length > 0 ? ordered.map(postSection) : ["No posts yet."]),
  ].join("\n\n") + "\n";
}
