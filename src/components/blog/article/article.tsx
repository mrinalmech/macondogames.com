import { Monitor } from "@/components/shared/monitor/monitor";
import { Body } from "@/components/blog/article/body/body";
import { formatPublished } from "@/sanity/lib/format";
import type { Post } from "@/sanity/types";
import styles from "./article.module.scss";

export function Article({ post }: { post: Post }) {
  return (
    <Monitor image={post.cover} preload>
      <header className={styles.header}>
        <h2 className={styles.title}>{post.title}</h2>
        <p className={styles.meta}>
          <time dateTime={post.publishedAt}>{formatPublished(post.publishedAt)}</time>
          {post.postedBy ? ` · Posted by ${post.postedBy}` : null}
          {post.commentCount > 0 ? (
            <>
              {" · "}
              <a href="#comments" className={styles.count}>
                {post.commentCount} {post.commentCount === 1 ? "comment" : "comments"}
              </a>
            </>
          ) : null}
        </p>
      </header>
      <Body value={post.body} />
    </Monitor>
  );
}
