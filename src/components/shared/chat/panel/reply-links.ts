import { site } from "@/lib/site";

// Janice writes a page as its path ("/press", "/blog/some-post") and another
// site as its full address. This finds both in a reply so the panel can make
// them links. Anything else stays text.

export type ReplyPart =
  | { kind: "text"; text: string }
  // A page of this site, by path.
  | { kind: "page"; text: string; href: string }
  | { kind: "site"; text: string; href: string };

// A path starts a word, and an address starts with its scheme.
const pattern = /https?:\/\/[^\s<>"']+|(?<=^|[\s(["'])\/[a-z0-9][a-z0-9-]*(?:\/[a-z0-9][a-z0-9-]*)*(?=$|[\s).,!?;:'"\]])/gi;
// Sentence punctuation after an address belongs to the sentence.
const trailing = /[.,!?;:'")\]]+$/;

const ownOrigin = new URL(site.url).origin;
const ownHosts = new Set([ownOrigin, ownOrigin.replace("://", "://www.")]);

function link(raw: string): ReplyPart {
  if (raw.startsWith("/")) return { kind: "page", text: raw, href: raw };

  const url = new URL(raw);
  if (ownHosts.has(url.origin)) {
    return { kind: "page", text: raw, href: `${url.pathname}${url.search}${url.hash}` };
  }
  return { kind: "site", text: raw, href: url.href };
}

export function replyParts(reply: string): ReplyPart[] {
  const parts: ReplyPart[] = [];
  let from = 0;

  for (const match of reply.matchAll(pattern)) {
    let raw = match[0];
    if (raw.startsWith("http")) {
      raw = raw.replace(trailing, "");
      if (!URL.canParse(raw)) continue;
    }
    const start = match.index;
    if (start > from) parts.push({ kind: "text", text: reply.slice(from, start) });
    parts.push(link(raw));
    from = start + raw.length;
  }

  if (from < reply.length) parts.push({ kind: "text", text: reply.slice(from) });
  return parts;
}
