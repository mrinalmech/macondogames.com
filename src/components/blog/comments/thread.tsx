"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import type { CommentStanding } from "@/app/api/comments/status/route";
import { CommentForm } from "@/components/blog/comments/comment-form/comment-form";
import { CommentText } from "@/components/blog/comments/comment-text/comment-text";
import { useLiveComments } from "@/components/blog/live-comments/live-comments";
import { forgetPosted, type PostedComment, postedHere, savePosted, usePosted } from "./posted";
import { useVisitKey } from "@/lib/form/use-visit-key";
import { commentAnchor, commentKey } from "@/lib/comments/ids";
import { formatPublished } from "@/sanity/lib/format";
import type { PostComment } from "@/sanity/types";
import styles from "./comments.module.scss";

// The comments under a post, oldest first, a page of threads at a time.
// Approved comments come with the page, and new ones join while it is open
// (live-comments.ts). A comment this browser posted that
// the page does not have yet is added here, from posted.ts, for its writer
// alone, and asks the site where it stands: still waiting, approved, or gone.

const pageSize = 20;

type Shown = PostComment & {
  // Its place among the post's approved comments, for its permalink.
  number: number | null;
  // Posted from this browser and not on the page yet.
  own: CommentStanding | null;
};

function fromPosted(comment: PostedComment, standing: CommentStanding | undefined): Shown {
  return {
    _id: comment.id,
    name: comment.name,
    body: comment.body,
    byStudio: false,
    parentId: comment.parentId,
    createdAt: comment.createdAt,
    number: null,
    own: standing ?? (comment.approved ? "approved" : "pending"),
  };
}

const byTime = (a: Shown, b: Shown) => Date.parse(a.createdAt) - Date.parse(b.createdAt);

const never = () => () => {};

// A link to one comment shows them all, so it is there to scroll to.
function useLinkedToComment() {
  return useSyncExternalStore(
    never,
    () => window.location.hash.startsWith("#comment-"),
    () => false,
  );
}

export function Thread({
  postId,
  slug,
  comments: pageComments,
  open,
  closesAt,
}: {
  postId: string;
  slug: string;
  comments: PostComment[];
  open: boolean;
  closesAt: string | null;
}) {
  const visit = useVisitKey();
  const comments = useLiveComments(slug, pageComments);
  // What the page came with, so what joins later can be announced.
  const [atOpen] = useState(() => new Set(pageComments.map((comment) => comment._id)));
  const arrived = comments.filter(
    (comment) => !atOpen.has(comment._id) && !postedHere(comment._id),
  ).length;
  const linked = useLinkedToComment();
  const [order, setOrder] = useState<"oldest" | "newest">("oldest");
  const [pages, setPages] = useState(1);
  const [standing, setStanding] = useState<Record<string, CommentStanding>>({});
  const [replyTo, setReplyTo] = useState<string | null>(null);
  const [sent, setSent] = useState(0);
  const focusOn = useRef<string | null>(null);
  const stored = usePosted(postId);

  const onPage = useMemo(() => new Set(comments.map((comment) => comment._id)), [comments]);
  // Comments this browser posted that the page has caught up with are let go.
  const posted = useMemo(() => stored.filter((comment) => !onPage.has(comment.id)), [stored, onPage]);
  const asking = useMemo(
    () => posted.filter((comment) => standing[comment.id] === undefined).map((comment) => comment.id),
    [posted, standing],
  );

  useEffect(() => {
    forgetPosted(stored.filter((comment) => onPage.has(comment.id)).map((comment) => comment.id));
  }, [stored, onPage]);

  // Asks once for each comment the page does not have yet.
  useEffect(() => {
    if (asking.length === 0) return;
    const controller = new AbortController();
    const keys = asking.map(commentKey);
    fetch(`/api/comments/status?ids=${keys.join(",")}`, { signal: controller.signal, cache: "no-store" })
      .then((response) => (response.ok ? response.json() : null))
      .then((data: { statuses?: Record<string, CommentStanding> } | null) => {
        if (!data?.statuses) return;
        const statuses = data.statuses;
        forgetPosted(asking.filter((id) => statuses[commentKey(id)] === "removed"));
        setStanding((current) => ({
          ...current,
          ...Object.fromEntries(asking.map((id) => [id, statuses[commentKey(id)] ?? "pending"])),
        }));
      })
      // Unanswered, a comment keeps showing as it was posted.
      .catch(() => {});
    return () => controller.abort();
  }, [asking]);

  // The page is cached, so a post that has closed since it was built still
  // has its form. The browser knows the time.
  const passed = useSyncExternalStore(
    never,
    () => closesAt !== null && Date.now() >= Date.parse(closesAt),
    () => false,
  );
  const closed = !open || passed;
  const limit = linked ? Number.POSITIVE_INFINITY : pages * pageSize;

  // The comment just posted takes focus, so a screen reader reads it with
  // its note, and it scrolls into view.
  useEffect(() => {
    if (!focusOn.current) return;
    document.getElementById(commentAnchor(focusOn.current))?.focus();
    focusOn.current = null;
  });

  const handlePosted = useCallback((comment: PostedComment) => {
    savePosted(comment);
    setStanding((current) => ({ ...current, [comment.id]: comment.approved ? "approved" : "pending" }));
    setReplyTo(null);
    setSent((count) => count + 1);
    focusOn.current = comment.id;
  }, []);

  function cancelReply(thread: string) {
    setReplyTo(null);
    document.getElementById(`reply-${commentKey(thread)}`)?.focus();
  }

  // Numbered in the order they were posted, whatever the sort. A reply
  // whose comment was taken down is not shown.
  const numbered = useMemo(() => {
    const ids = new Set(comments.map((comment) => comment._id));
    const shown = comments.filter((comment) => !comment.parentId || ids.has(comment.parentId));
    const numbers = new Map(
      [...shown]
        .sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt))
        .map((comment, index) => [comment._id, index + 1]),
    );
    return shown.map((comment): Shown => ({
      ...comment,
      number: numbers.get(comment._id) ?? null,
      own: null,
    }));
  }, [comments]);

  const all = [
    ...numbered,
    ...posted
      .filter((comment) => standing[comment.id] !== "removed")
      .map((comment) => fromPosted(comment, standing[comment.id])),
  ];
  const threads = all.filter((comment) => !comment.parentId).sort(byTime);
  if (order === "newest") threads.reverse();
  const repliesTo = (id: string) => all.filter((comment) => comment.parentId === id).sort(byTime);
  // The visitor's own comments show however far down they are.
  const shown = threads.filter((comment, index) => index < limit || comment.own);
  const hidden = threads.length - shown.length;
  const canReply = !closed;

  function view(comment: Shown, thread: string) {
    return (
      <article
        id={commentAnchor(comment._id)}
        className={styles.comment}
        data-own={comment.own ? "" : undefined}
        data-studio={comment.byStudio ? "" : undefined}
        tabIndex={comment.own ? -1 : undefined}
      >
        <header className={styles.meta}>
          <span className={styles.name}>{comment.name}</span>
          {comment.byStudio ? <span className={styles.badge}>Studio</span> : null}
          <time className={styles.date} dateTime={comment.createdAt}>
            {formatPublished(comment.createdAt)}
          </time>
          {comment.number ? (
            <a
              href={`#${commentAnchor(comment._id)}`}
              className={styles.permalink}
              aria-label={`Link to comment ${comment.number}`}
            >
              #{comment.number}
            </a>
          ) : null}
        </header>
        <CommentText text={comment.body} />
        {comment.own === "pending" ? (
          <p className={styles.note}>Waiting for approval. Only you can see this.</p>
        ) : null}
        {comment.own === "approved" ? (
          <p className={styles.note}>Approved. Everyone will see it in a minute or so.</p>
        ) : null}
        {canReply && !comment.own ? (
          <button
            type="button"
            id={comment._id === thread ? `reply-${commentKey(thread)}` : undefined}
            className={styles.reply}
            aria-label={`Reply to ${comment.name}`}
            aria-expanded={replyTo === thread}
            onClick={() => setReplyTo(thread)}
          >
            Reply
          </button>
        ) : null}
      </article>
    );
  }

  return (
    <div className={styles.thread}>
      {/* New comments appear in place; a screen reader hears that they did. */}
      <p className="sr-only" aria-live="polite">
        {arrived > 0
          ? `${arrived} new ${arrived === 1 ? "comment" : "comments"} since you opened this page.`
          : ""}
      </p>
      {threads.length > 1 ? (
        <div className={styles.sort} role="group" aria-label="Sort comments">
          {(["oldest", "newest"] as const).map((value) => (
            <button
              key={value}
              type="button"
              className={styles.sortButton}
              aria-pressed={order === value}
              onClick={() => setOrder(value)}
            >
              {value === "oldest" ? "Oldest first" : "Newest first"}
            </button>
          ))}
        </div>
      ) : null}

      {threads.length > 0 ? (
        <ol className={styles.list}>
          {shown.map((comment) => {
            const replies = repliesTo(comment._id);
            return (
              <li key={comment._id} className={styles.item}>
                {view(comment, comment._id)}
                {replies.length > 0 ? (
                  <ol className={styles.replies}>
                    {replies.map((reply) => (
                      <li key={reply._id}>{view(reply, comment._id)}</li>
                    ))}
                  </ol>
                ) : null}
                {replyTo === comment._id && canReply ? (
                  <div className={styles.replyForm}>
                    <CommentForm
                      key={`${visit}-${sent}`}
                      postId={postId}
                      parentId={comment._id}
                      heading={`Reply to ${comment.name}`}
                      onPosted={handlePosted}
                      onCancel={() => cancelReply(comment._id)}
                      focusOnMount
                    />
                  </div>
                ) : null}
              </li>
            );
          })}
        </ol>
      ) : (
        <p className={styles.empty}>No comments yet.</p>
      )}

      {hidden > 0 ? (
        <button
          type="button"
          className={styles.more}
          onClick={() => setPages((current) => current + 1)}
        >
          Show {Math.min(hidden, pageSize)} more {hidden === 1 ? "comment" : "comments"}
        </button>
      ) : null}

      {closed ? (
        <p className={styles.closed}>Comments are closed on this post.</p>
      ) : (
        <div className={styles.newComment}>
          <CommentForm
            key={`${visit}-${sent}`}
            postId={postId}
            heading="Leave a comment"
            onPosted={handlePosted}
          />
        </div>
      )}
    </div>
  );
}
