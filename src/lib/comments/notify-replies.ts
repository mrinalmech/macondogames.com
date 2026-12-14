import "server-only";
import { tellCommenter } from "./mail";
import { commentStore } from "./store";

// Emails the people whose comments got an approved reply, if they asked to
// hear about replies. It runs after a comment is approved, from the Studio
// (bust-cache.ts, /api/revalidate) or automatically (post-comment.ts). It
// works from the dataset alone, so calling it when nothing changed sends
// nothing: each reply is marked notifiedAt, once, before its email goes.

type Waiting = {
  _id: string;
  _rev: string;
  name: string | null;
  email: string | null;
  body: string | null;
  post: { title: string | null; slug: string | null } | null;
  parent: {
    _id: string;
    name: string | null;
    email: string | null;
    status: string | null;
    notify: boolean | null;
    unsubscribeToken: string | null;
  } | null;
};

const waitingQuery = `*[_type == "comment" && status == "approved" && defined(parent) && !defined(notifiedAt)] {
  _id,
  _rev,
  name,
  email,
  body,
  "post": post-> { title, "slug": slug.current },
  "parent": parent-> { _id, name, email, status, notify, unsubscribeToken }
}`;

const same = (a: string | null, b: string | null) =>
  !!a && !!b && a.trim().toLowerCase() === b.trim().toLowerCase();

// Returns how many emails went out.
export async function notifyReplies() {
  const store = commentStore();
  if (!store) return 0;

  let waiting: Waiting[];
  try {
    waiting = await store.fetch<Waiting[]>(waitingQuery);
  } catch (error) {
    console.error("Comments: could not look for replies to announce.", error);
    return 0;
  }

  let sent = 0;
  for (const reply of waiting) {
    // Claimed first, so two servers, or two calls, never send it twice.
    try {
      await store
        .patch(reply._id)
        .ifRevisionId(reply._rev)
        .set({ notifiedAt: new Date().toISOString() })
        .commit();
    } catch {
      continue;
    }

    const { parent, post } = reply;
    if (
      !parent?.notify ||
      parent.status !== "approved" ||
      !parent.email ||
      !parent.unsubscribeToken ||
      // Nobody needs to hear about their own reply.
      same(parent.email, reply.email) ||
      !post?.title ||
      !post.slug
    ) {
      continue;
    }

    const told = await tellCommenter({
      to: parent.email,
      name: parent.name ?? "there",
      commentId: parent._id,
      token: parent.unsubscribeToken,
      reply: { id: reply._id, name: reply.name ?? "Someone", body: reply.body ?? "" },
      post: { title: post.title, slug: post.slug },
    });
    if (told) sent += 1;
  }
  return sent;
}
