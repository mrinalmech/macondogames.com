import "server-only";
import { SESv2Client, SendEmailCommand, type MessageHeader } from "@aws-sdk/client-sesv2";
import { site } from "@/lib/site";
import { commentAnchor, commentKey } from "./ids";

// Comment email, sent through SES like the contact form's: a note to the
// studio for each new comment, and a note to a commenter who asked to hear
// about replies. Both come from contact@, the one address the SES key may
// send from.

const sesRegion = "ap-south-1";
const sender = `${site.name} <contact@macondogames.com>`;

let client: SESv2Client | undefined;

function recipients() {
  return (process.env.CONTACT_TO ?? "")
    .split(",")
    .map((address) => address.trim())
    .filter(Boolean);
}

// A crafted request can put line breaks in a field. They must not reach a
// subject, where they would read as new mail headers.
function oneLine(value: string) {
  return value.replace(/[\r\n\t]+/g, " ").trim();
}

async function send(input: {
  to: string[];
  subject: string;
  text: string;
  replyTo?: string;
  headers?: MessageHeader[];
}) {
  client ??= new SESv2Client({ region: sesRegion });
  try {
    await client.send(
      new SendEmailCommand({
        FromEmailAddress: sender,
        Destination: { ToAddresses: input.to },
        ReplyToAddresses: input.replyTo ? [input.replyTo] : undefined,
        Content: {
          Simple: {
            Subject: { Data: oneLine(input.subject), Charset: "UTF-8" },
            Body: { Text: { Data: input.text, Charset: "UTF-8" } },
            Headers: input.headers,
          },
        },
      }),
    );
    return true;
  } catch (error) {
    // The error names the cause without the comment, so it is safe to log.
    console.error("Comments: SES did not accept an email.", error);
    return false;
  }
}

export function postUrl(slug: string, commentId?: string) {
  const url = `${site.url}/blog/${slug}`;
  return commentId ? `${url}#${commentAnchor(commentId)}` : url;
}

export type StudioNotice = {
  id: string;
  status: "pending" | "approved";
  heldFor: string | null;
  name: string;
  email: string;
  website: string | null;
  body: string;
  post: { title: string; slug: string };
  replyTo: string | null;
};

// Tells the studio a comment came in, and where to approve it.
export async function tellStudio(comment: StudioNotice) {
  const to = recipients();
  if (to.length === 0) {
    if (process.env.NODE_ENV !== "production") {
      console.info("Comments: CONTACT_TO is not set, so the studio was not emailed.");
    } else {
      console.error("Comments: CONTACT_TO is not set.");
    }
    return false;
  }

  const waiting = comment.status === "pending";
  return send({
    to,
    replyTo: comment.email,
    subject: `[Comment${waiting ? ", waiting" : ""}] ${comment.name} on ${comment.post.title}`,
    text: [
      waiting
        ? `A comment is waiting for approval${comment.heldFor ? ` (${comment.heldFor})` : ""}.`
        : "A comment was approved automatically: this address has had a comment approved before.",
      "",
      `Post: ${postUrl(comment.post.slug, waiting ? undefined : comment.id)}`,
      comment.replyTo ? `In reply to: ${comment.replyTo}` : null,
      `Name: ${oneLine(comment.name)}`,
      `Email: ${comment.email}`,
      comment.website ? `Website: ${comment.website}` : null,
      "",
      comment.body,
      "",
      `Approve, reply, or trash it in the Studio: ${site.url}/admin/intent/edit/id=${comment.id};type=comment`,
    ]
      .filter((line) => line !== null)
      .join("\n"),
  });
}

export function unsubscribeUrl(commentId: string, token: string) {
  const query = new URLSearchParams({ c: commentKey(commentId), t: token });
  return `${site.url}/api/comments/unsubscribe?${query}`;
}

export type ReplyNotice = {
  to: string;
  name: string;
  commentId: string;
  token: string;
  reply: { id: string; name: string; body: string };
  post: { title: string; slug: string };
};

// Tells a commenter someone replied. Mail apps show their own unsubscribe
// button from the List-Unsubscribe headers, and one press unsubscribes
// (RFC 8058).
export async function tellCommenter(notice: ReplyNotice) {
  const unsubscribe = unsubscribeUrl(notice.commentId, notice.token);
  return send({
    to: [notice.to],
    subject: `${notice.reply.name} replied to your comment on ${notice.post.title}`,
    text: [
      `Hi ${oneLine(notice.name)},`,
      "",
      `${oneLine(notice.reply.name)} replied to your comment on "${notice.post.title}":`,
      "",
      notice.reply.body,
      "",
      `Read it on the site: ${postUrl(notice.post.slug, notice.reply.id)}`,
      "",
      "You asked to be emailed when someone replies to your comment.",
      `To stop these emails, open ${unsubscribe}`,
    ].join("\n"),
    headers: [
      { Name: "List-Unsubscribe", Value: `<${unsubscribe}>` },
      { Name: "List-Unsubscribe-Post", Value: "List-Unsubscribe=One-Click" },
    ],
  });
}
