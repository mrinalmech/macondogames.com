import { Monitor } from "@/components/shared/monitor/monitor";
import { formatPublished } from "@/sanity/lib/format";
import type { PostCard } from "@/sanity/types";
import { ReadMore } from "@/components/shared/read-more/read-more";
import styles from "./post-list.module.scss";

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
            <h2 className={styles.title}>{post.title}</h2>
            <p className={styles.meta}>
              <time dateTime={post.publishedAt}>{formatPublished(post.publishedAt)}</time>
              {post.postedBy ? ` · Posted by ${post.postedBy}` : null}
              {post.commentCount > 0
                ? ` · ${post.commentCount} ${post.commentCount === 1 ? "comment" : "comments"}`
                : null}
            </p>
            {post.excerpt ? <p className={styles.excerpt}>{post.excerpt}</p> : null}
          </Monitor>
        </li>
      ))}
    </ul>
  );
}
