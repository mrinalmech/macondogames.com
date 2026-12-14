import { Monitor } from "@/components/shared/monitor/monitor";
import { Body } from "@/components/blog/article/body/body";
import { TitleCommentCount } from "@/components/blog/live-comments/comment-count";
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
          <TitleCommentCount slug={post.slug} initial={post.commentCount} className={styles.count} />
        </p>
      </header>
      <Body value={post.body} />
    </Monitor>
  );
}
