import type { PortableTextBlock } from "@portabletext/types";

// A post's body as plain text, for the chat's knowledge pack. Headings,
// links, captions, and what each picture and clip shows all carry meaning,
// so they stay. Asset files and styling do not.

type Span = { _type?: string; text?: string; marks?: string[] };
type MarkDef = { _key: string; _type?: string; href?: string };
type Picture = { alt?: string | null; description?: string | null } | null | undefined;

type Block = PortableTextBlock & {
  style?: string;
  listItem?: string;
  children?: Span[];
  markDefs?: MarkDef[];
  alt?: string | null;
  caption?: string | null;
  description?: string | null;
  left?: Picture;
  right?: Picture;
};

function line(text: string | null | undefined) {
  return text?.replace(/\s+/g, " ").trim() ?? "";
}

function spans(block: Block) {
  const links = new Map(
    (block.markDefs ?? [])
      .filter((mark) => mark._type === "link" && mark.href)
      .map((mark) => [mark._key, mark.href as string]),
  );

  return (block.children ?? [])
    .map((span) => {
      const text = span.text ?? "";
      const href = span.marks?.map((mark: string) => links.get(mark)).find(Boolean);
      return href && text.trim() ? `${text} (${href})` : text;
    })
    .join("");
}

// One picture or clip, in brackets, so it reads apart from the prose.
function media(kind: string, shows: string[], caption: string | null | undefined) {
  // Alt text and captions often end in a full stop. The join adds its own.
  const sentence = (text: string | null | undefined) => line(text).replace(/\.+$/, "");
  const parts = shows.map(sentence).filter(Boolean);
  const said = sentence(caption);
  if (said) parts.push(`Caption: ${said}`);
  return parts.length > 0 ? `[${kind}: ${parts.join(". ")}]` : "";
}

function blockText(block: Block) {
  switch (block._type) {
    case "block": {
      const text = line(spans(block));
      if (!text) return "";
      if (block.style === "h2") return `## ${text}`;
      if (block.style === "h3") return `### ${text}`;
      if (block.listItem) return `- ${text}`;
      return text;
    }
    case "image":
      return media("Image", [block.alt ?? ""], block.caption);
    case "imagePair":
      return media("Images", [block.left?.alt ?? "", block.right?.alt ?? ""], block.caption);
    case "video":
      return media("Clip", [block.description ?? ""], block.caption);
    case "videoPair":
      return media(
        "Clips",
        [block.left?.description ?? "", block.right?.description ?? ""],
        block.caption,
      );
    default:
      return "";
  }
}

// Takes any of the body's blocks: Sanity's text blocks and the site's own
// picture and clip blocks.
export function postText(body: readonly object[] | null | undefined) {
  return (body ?? [])
    .map((block) => blockText(block as Block))
    .filter(Boolean)
    .join("\n\n");
}
