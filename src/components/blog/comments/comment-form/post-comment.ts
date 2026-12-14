"use server";

import { headers } from "next/headers";
import { isCommentId, newCommentId } from "@/lib/comments/ids";
import { tellStudio } from "@/lib/comments/mail";
import { commentsCloseAt, commentsOpen, readCommentSettings } from "@/lib/comments/rules";
import { commentStore } from "@/lib/comments/store";
import { clientIp } from "@/lib/guard/client-ip";
import { createRateLimit } from "@/lib/guard/rate-limit";
import { recaptchaActions } from "@/lib/guard/recaptcha";
import { passesRecaptcha } from "@/lib/guard/verify-recaptcha";
import { clearSite } from "@/sanity/lib/clear-site";
import { decide } from "./moderation";
import { type FieldErrors, fieldNames, type Fields, normalizeWebsite, validate } from "./fields";
import type { PostedComment } from "@/components/blog/comments/posted";

export type PostState =
  | { status: "idle" }
  | { status: "invalid"; errors: FieldErrors }
  // The same comment from the same address is already on this post.
  | { status: "duplicate" }
  // The post stopped taking comments, or the comment it answers is gone.
  | { status: "closed" }
  | { status: "limited" }
  // The spam check refused it, or it could not be stored.
  | { status: "failed" }
  | { status: "posted"; comment: PostedComment };

// Comments per address per ten minutes, on this server.
const allow = createRateLimit({ limit: 5, windowMs: 10 * 60 * 1000 });

type PostFacts = {
  _id: string;
  title: string;
  slug: string;
  publishedAt: string;
  allowComments: boolean | null;
  commentsCloseAt: string | null;
};

type ParentFacts = { _id: string; post: string | null; parent: string | null; status: string | null; name: string | null };

const factsQuery = `{
  "post": *[_type == "post" && _id == $post][0] {
    _id, title, "slug": slug.current, publishedAt, allowComments, commentsCloseAt
  },
  "settings": *[_id == "commentSettings"][0] { autoApprove, maxLinks, holdWords, closeAfterDays },
  "parent": *[_type == "comment" && _id == $parent][0] {
    _id, "post": post._ref, "parent": parent._ref, status, name
  },
  "duplicate": count(*[_type == "comment" && post._ref == $post && lower(email) == $email && body == $text]) > 0,
  "returning": count(*[_type == "comment" && status == "approved" && lower(email) == $email]) > 0
}`;

type Facts = {
  post: PostFacts | null;
  settings: Parameters<typeof readCommentSettings>[0];
  parent: ParentFacts | null;
  duplicate: boolean;
  returning: boolean;
};

export async function postComment(_previous: PostState, formData: FormData): Promise<PostState> {
  const text = (key: string) => {
    const value = formData.get(key);
    return typeof value === "string" ? value : "";
  };

  // The hidden website field is a bot trap. It gets an answer that looks
  // like a held comment, so a bot learns nothing.
  if (text("website")) return { status: "closed" };

  const fields = Object.fromEntries(fieldNames.map((name) => [name, text(name).trim()])) as Fields;
  const errors = validate(fields);
  if (Object.keys(errors).length > 0) return { status: "invalid", errors };
  fields.url = normalizeWebsite(fields.url);

  const postId = text("postId");
  const parentId = text("parentId");
  if (!postId || (parentId && !isCommentId(parentId))) return { status: "failed" };

  if (!allow(clientIp(await headers()) || "unknown")) return { status: "limited" };

  if (!(await passesRecaptcha(text("g-recaptcha-response"), recaptchaActions.comment))) {
    return { status: "failed" };
  }

  const store = commentStore();
  if (!store) {
    // Local dev runs without a write token and only notes the comment. A
    // live site without one refuses it.
    if (process.env.NODE_ENV !== "production") {
      console.info("Comments: SANITY_API_WRITE_TOKEN is not set, so the comment was not stored.");
      return {
        status: "posted",
        comment: {
          id: newCommentId(),
          postId,
          parentId: parentId || null,
          name: fields.name,
          website: fields.url || null,
          body: fields.comment,
          createdAt: new Date().toISOString(),
          approved: false,
        },
      };
    }
    console.error("Comments: SANITY_API_WRITE_TOKEN is not set.");
    return { status: "failed" };
  }

  const email = fields.email.toLowerCase();
  let facts: Facts;
  try {
    facts = await store.fetch<Facts>(factsQuery, {
      post: postId,
      parent: parentId || "none",
      email,
      // "body" is one of the names Sanity keeps for its own options.
      text: fields.comment,
    });
  } catch (error) {
    console.error("Comments: could not read the post.", error);
    return { status: "failed" };
  }

  const { post, parent } = facts;
  if (!post?.slug) return { status: "failed" };
  const settings = readCommentSettings(facts.settings);
  if (!commentsOpen(post.allowComments, commentsCloseAt(post, settings))) {
    return { status: "closed" };
  }
  // A reply answers an approved comment on the same post. Threads are one
  // level deep, so a reply to a reply joins its thread.
  if (parentId && (!parent || parent.post !== post._id || parent.status !== "approved")) {
    return { status: "closed" };
  }
  if (facts.duplicate) return { status: "duplicate" };

  const decision = decide({ fields, settings, returning: facts.returning });
  const notify = formData.get("notify") === "yes";
  const id = newCommentId();
  const thread = parent ? (parent.parent ?? parent._id) : null;

  let createdAt: string;
  try {
    const created = await store.create({
      _id: id,
      _type: "comment",
      status: decision.status,
      ...(decision.heldFor && { heldFor: decision.heldFor }),
      post: { _type: "reference", _ref: post._id, _weak: true },
      ...(thread && { parent: { _type: "reference", _ref: thread, _weak: true } }),
      name: fields.name,
      email,
      ...(fields.url && { website: fields.url }),
      body: fields.comment,
      notify,
      ...(notify && { unsubscribeToken: crypto.randomUUID() }),
    });
    createdAt = created._createdAt;
  } catch (error) {
    console.error("Comments: Sanity did not store the comment.", error);
    return { status: "failed" };
  }

  // The comment is stored, so the visitor is told it is, whatever the
  // email does.
  await tellStudio({
    id,
    status: decision.status,
    heldFor: decision.heldFor,
    name: fields.name,
    email,
    website: fields.url || null,
    body: fields.comment,
    post: { title: post.title, slug: post.slug },
    replyTo: parent?.name ?? null,
  });

  if (decision.status === "approved") await clearSite({ soon: true });

  return {
    status: "posted",
    comment: {
      id,
      postId: post._id,
      parentId: thread,
      name: fields.name,
      website: fields.url || null,
      body: fields.comment,
      createdAt,
      approved: decision.status === "approved",
    },
  };
}
