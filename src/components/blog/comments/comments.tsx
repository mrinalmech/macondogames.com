import { cacheLife } from "next/cache";
import { HeadingCommentCount } from "@/components/blog/live-comments/comment-count";
import { type CommentSettings, commentsCloseAt, commentsOpen } from "@/lib/comments/rules";
import type { Post } from "@/sanity/types";
import { Thread } from "./thread";
import styles from "./comments.module.scss";

// Minimum lifetime of a cached answer. A cache that expires within 5
// minutes would make the form a hole filled on every request.
const minRevalidate = 5 * 60;
const expireAfter = 24 * 60 * 60;

// Whether the post takes comments right now. The page is prerendered, so
// the answer is cached until the post closes, and the page is rebuilt then
// without its form.
async function openNow(allowComments: boolean | null, closesAt: string | null) {
  "use cache";
  const now = Date.now();
  const open = commentsOpen(allowComments, closesAt, now);
  if (open && closesAt) {
    const revalidate = Math.max(minRevalidate, Math.ceil((Date.parse(closesAt) - now) / 1000));
    cacheLife({ revalidate, expire: revalidate + expireAfter });
  } else {
    cacheLife("max");
  }
  return open;
}

export async function Comments({ post, settings }: { post: Post; settings: CommentSettings }) {
  const closesAt = commentsCloseAt(post, settings);
  const open = await openNow(post.allowComments, closesAt);
  // A post with comments switched off and none to show has no section.
  if (!open && post.comments.length === 0) return null;

  return (
    <section id="comments" className={styles.comments} aria-labelledby="comments-heading">
      <h2 id="comments-heading" className={styles.heading}>
        Comments
        <HeadingCommentCount slug={post.slug} initial={post.commentCount} />
      </h2>
      <Thread postId={post._id} slug={post.slug} comments={post.comments} open={open} closesAt={closesAt} />
    </section>
  );
}
