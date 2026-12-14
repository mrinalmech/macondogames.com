import { timingSafeEqual } from "node:crypto";
import { commentIdPrefix, isCommentKey } from "@/lib/comments/ids";
import { commentStore } from "@/lib/comments/store";
import { site } from "@/lib/site";

// Stops the reply emails for one comment. The link in each email carries the
// comment's key and its own token. Opening it shows a button, and only the
// button's POST unsubscribes: mail scanners open every link in a message, and
// would otherwise unsubscribe people who never asked. A mail app's own
// unsubscribe button posts here directly (RFC 8058).

function page(title: string, text: string, form?: string) {
  // The stylesheet the site's pages load is not this route's, so the page
  // carries its own few rules. The CSP allows inline styles.
  const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>${title} · ${site.name}</title>
<style>
body { margin: 0; min-height: 100vh; display: grid; place-items: center; background: #0e2442; color: #e8eef4; font: 1.2rem/1.5 ui-monospace, monospace; }
main { max-width: 34rem; margin: 2rem; padding: 1.5rem 1.75rem; border: 2px solid #4de8e0; background: #10151d; }
h1 { margin: 0 0 0.75rem; color: #4de8e0; font-size: 1.5rem; text-transform: uppercase; }
p { margin: 0 0 1rem; }
a { color: inherit; }
button { padding: 0.5rem 1rem; border: 2px solid #4de8e0; background: none; color: #4de8e0; font: inherit; text-transform: uppercase; cursor: pointer; }
button:focus-visible, a:focus-visible { outline: 3px solid #4de8e0; outline-offset: 3px; }
</style>
</head>
<body>
<main>
<h1>${title}</h1>
<p>${text}</p>
${form ?? ""}
<p><a href="${site.url}/blog">Back to the blog</a></p>
</main>
</body>
</html>`;
  return new Response(html, {
    headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" },
  });
}

const notFound = () =>
  page("Link not found", "This unsubscribe link is not valid, or its comment was deleted.");

function params(url: URL) {
  const key = url.searchParams.get("c") ?? "";
  const token = url.searchParams.get("t") ?? "";
  // The token is a UUID too (post-comment.ts).
  return isCommentKey(key) && isCommentKey(token) ? { key, token } : null;
}

function matches(provided: string, expected: string | null) {
  if (!expected) return false;
  const left = Buffer.from(provided);
  const right = Buffer.from(expected);
  return left.length === right.length && timingSafeEqual(left, right);
}

async function find(key: string, token: string) {
  const store = commentStore();
  if (!store) return null;
  const id = `${commentIdPrefix}${key}`;
  const comment = await store.fetch<{ _id: string; unsubscribeToken: string | null } | null>(
    `*[_type == "comment" && _id == $id][0] { _id, unsubscribeToken }`,
    { id },
  );
  return comment && matches(token, comment.unsubscribeToken) ? { store, id } : null;
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const found = params(url);
  if (!found) return notFound();

  const action = `?${new URLSearchParams({ c: found.key, t: found.token })}`;
  return page(
    "Reply emails",
    "Stop emailing me when someone replies to my comment.",
    `<form method="post" action="${action}"><p><button type="submit">Unsubscribe</button></p></form>`,
  );
}

export async function POST(request: Request) {
  const found = params(new URL(request.url));
  if (!found) return notFound();

  try {
    const comment = await find(found.key, found.token);
    if (!comment) return notFound();
    await comment.store.patch(comment.id).set({ notify: false }).commit();
  } catch (error) {
    console.error("Comments: could not unsubscribe.", error);
    return page("Something went wrong", "We couldn't unsubscribe you just now. Try the link again later.");
  }

  return page("Unsubscribed", "You won't get any more emails about replies to this comment.");
}
