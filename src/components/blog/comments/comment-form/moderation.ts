import type { CommentSettings } from "@/lib/comments/rules";
import type { Fields } from "./fields";

// Whether a new comment goes up at once or waits for the studio. Every
// comment waits unless its address already has an approved comment, and
// even then it waits when it trips a rule. heldFor is shown in the Studio.

const link = /\bhttps?:\/\/|\bwww\./gi;

export function countLinks(text: string) {
  return text.match(link)?.length ?? 0;
}

// The first rule the comment trips, in words for the Studio, or null.
export function holdReason(fields: Fields, settings: CommentSettings) {
  const links = countLinks(fields.comment);
  if (links > settings.maxLinks) {
    return `${links} links, more than ${settings.maxLinks}`;
  }

  const text = [fields.name, fields.email, fields.url, fields.comment].join("\n").toLowerCase();
  const word = settings.holdWords.find((entry) => text.includes(entry));
  if (word) return `contains "${word}"`;

  return null;
}

export type Decision =
  | { status: "approved"; heldFor: null }
  | { status: "pending"; heldFor: string };

export function decide({
  fields,
  settings,
  returning,
}: {
  fields: Fields;
  settings: CommentSettings;
  // The address already has an approved comment.
  returning: boolean;
}): Decision {
  const held = holdReason(fields, settings);
  if (held) return { status: "pending", heldFor: held };
  if (!settings.autoApprove) return { status: "pending", heldFor: "automatic approval is off" };
  if (!returning) return { status: "pending", heldFor: "first comment from this address" };
  return { status: "approved", heldFor: null };
}
