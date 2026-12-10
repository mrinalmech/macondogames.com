import { Monitor } from "@/components/shared/monitor/monitor";
import { formatPublished } from "@/sanity/lib/format";
import { excerptMax, titleMax } from "@/sanity/lib/post-limits";
import type { PostCard } from "@/sanity/types";
import { ReadMore } from "@/components/shared/read-more/read-more";
import styles from "./post-list.module.scss";

// Text as long as the Studio allows. Each card lays out a title and an
// excerpt this long, unseen, beneath the real ones (post-list.module.scss), so
// every card is as tall as the longest post could make it, at any width and
// text spacing, and a short post's spare room falls below its excerpt. How
// text wraps depends on its word lengths, and no one length wraps worst at
// every width, so there is a copy in words of 8, 12, and 16 letters and the
// card keeps the tallest.
const wordLengths = [8, 12, 16];
function room(length: number, word: number) {
  return `${"m".repeat(word)} `.repeat(Math.ceil(length / (word + 1))).slice(0, length).trimEnd();
}
const rooms = wordLengths.map((word) => ({
  word,
  title: room(titleMax, word),
  excerpt: room(excerptMax, word),
}));

export function PostList({ posts }: { posts: PostCard[] }) {
  if (posts.length === 0) {
    return <p className={styles.empty}>No posts yet.</p>;
  }

  return (
    <ul className={styles.list}>
      {posts.map((post, index) => (
        <li key={post._id}>
          <Monitor
            image={post.cover}
            preload={index === 0}
            control={
              <ReadMore href={`/blog/${post.slug}`} title={post.title} preload={index === 0} />
            }
          >
            <div className={styles.text}>
              <div className={styles.copy}>
                <h2 className={styles.title}>{post.title}</h2>
                <p className={styles.meta}>
                  <time dateTime={post.publishedAt}>{formatPublished(post.publishedAt)}</time>
                  {post.postedBy ? ` · Posted by ${post.postedBy}` : null}
                </p>
                {post.excerpt ? <p className={styles.excerpt}>{post.excerpt}</p> : null}
              </div>
              {rooms.map((r) => (
                <div key={r.word} className={styles.room} aria-hidden>
                  <span className={styles.title} data-room={r.title} />
                  <span className={styles.meta}>{" "}</span>
                  <span className={styles.excerpt} data-room={r.excerpt} />
                </div>
              ))}
            </div>
          </Monitor>
        </li>
      ))}
    </ul>
  );
}
