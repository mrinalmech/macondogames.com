import { Monitor } from "@/components/shared/monitor/monitor";
import { formatPublished } from "@/sanity/lib/format";
import { excerptMax, titleMax } from "@/sanity/lib/post-limits";
import type { PostCard } from "@/sanity/types";
import { ReadMore } from "@/components/shared/read-more/read-more";
import styles from "./post-list.module.scss";

// Text as long as the Studio allows, in ten-letter words. Each card lays out
// a title and an excerpt this long, unseen, beneath the real ones
// (post-list.module.scss), so every card holds room for the longest post at
// any width and text spacing, and a short post's spare room falls below its
// excerpt. Ten letters wraps within a line of real text at every width; should
// a post need that line, the list's equal rows stretch every card to match.
function room(length: number) {
  return "mmmmmmmmmm ".repeat(Math.ceil(length / 11)).slice(0, length).trimEnd();
}
const titleRoom = room(titleMax);
const excerptRoom = room(excerptMax);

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
              <div className={styles.room} aria-hidden>
                <span className={styles.title} data-room={titleRoom} />
                <span className={styles.meta}>&nbsp;</span>
                <span className={styles.excerpt} data-room={excerptRoom} />
              </div>
            </div>
          </Monitor>
        </li>
      ))}
    </ul>
  );
}
