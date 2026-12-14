// A comment is plain text. Web addresses in it become links, and nothing
// else does: no HTML, no Markdown.

export type Piece = { text: string; href?: string };

const address = /\b(?:https?:\/\/|www\.)[^\s<>"]+/gi;
// Punctuation that ends a sentence, not the address.
const trailing = /[.,;:!?'")\]]+$/;

function link(raw: string): Piece[] {
  let text = raw;
  let rest = "";
  const end = text.match(trailing);
  if (end) {
    // Keep a closing bracket that closes one in the address, as on Wikipedia.
    let cut = end[0];
    if (cut.startsWith(")") && text.slice(0, -cut.length).includes("(")) cut = cut.slice(1);
    if (cut) {
      rest = cut;
      text = text.slice(0, -cut.length);
    }
  }
  const href = text.toLowerCase().startsWith("www.") ? `https://${text}` : text;
  try {
    const url = new URL(href);
    if (url.protocol !== "https:" && url.protocol !== "http:") throw new Error();
  } catch {
    return [{ text: raw }];
  }
  return rest ? [{ text, href }, { text: rest }] : [{ text, href }];
}

export function splitLinks(text: string): Piece[] {
  const pieces: Piece[] = [];
  let at = 0;
  for (const match of text.matchAll(address)) {
    const start = match.index ?? 0;
    if (start > at) pieces.push({ text: text.slice(at, start) });
    pieces.push(...link(match[0]));
    at = start + match[0].length;
  }
  if (at < text.length) pieces.push({ text: text.slice(at) });

  // Neighbouring plain pieces join, so the result reads as the text does.
  return pieces.reduce<Piece[]>((joined, piece) => {
    const last = joined.at(-1);
    if (last && !last.href && !piece.href) last.text += piece.text;
    else joined.push({ ...piece });
    return joined;
  }, []);
}

// Paragraphs at blank lines. Single line breaks stay inside a paragraph.
export function paragraphs(text: string) {
  return text
    .replace(/\r\n?/g, "\n")
    .split(/\n\s*\n/)
    .map((paragraph) => paragraph.trim())
    .filter(Boolean);
}
