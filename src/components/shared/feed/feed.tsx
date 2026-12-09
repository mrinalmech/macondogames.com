"use client";

import Image from "next/image";
import { formatPublished } from "@/sanity/lib/format";
import { useFeed } from "./feed-store";
import { BrandIcon } from "@/components/shared/brand-icon/brand-icon";
import styles from "./feed.module.scss";

const labels = {
  steam: "Steam",
  instagram: "Instagram",
} as const;

// Rendered in the browser only, from the feed kept for the whole visit.
export function Feed() {
  const posts = useFeed();
  if (!posts || posts.length === 0) return null;

  return (
    <ul className={styles.list} aria-label="Latest from Steam and Instagram">
      {posts.map((post) => (
        <li key={post.id}>
          <a className={styles.post} href={post.href} target="_blank" rel="noreferrer">
            <BrandIcon brand={post.platform} className={styles[post.platform]} />
            <span className={styles.text}>
              <span className={styles.name}>{labels[post.platform]}</span>
              <time className={styles.date} dateTime={post.publishedAt}>
                {formatPublished(post.publishedAt)}
              </time>
              <span className={styles.title}>{post.title}</span>
            </span>
            {post.image ? <FeedImage src={post.image} /> : null}
            {post.excerpt ? <span className={styles.excerpt}>{post.excerpt}</span> : null}
          </a>
        </li>
      ))}
    </ul>
  );
}

// The tube glass is about 14rem across. Steam and Instagram pictures are
// resized to that. Any other host stays a plain image so the feed still renders.
// The slot shows the tube glass until the picture has loaded, then the picture
// fades in over it (see frame-reveal.ts).
function FeedImage({ src }: { src: string }) {
  return (
    <span className={styles.frame} data-frame="" suppressHydrationWarning>
      {canOptimize(src) ? (
        <Image src={src} alt="" fill sizes="14rem" data-part="" className={styles.image} />
      ) : (
        // eslint-disable-next-line @next/next/no-img-element -- this host is not in remotePatterns
        <img src={src} alt="" data-part="" className={styles.image} />
      )}
    </span>
  );
}

function canOptimize(src: string) {
  try {
    const host = new URL(src).hostname;
    return host === "clan.fastly.steamstatic.com" || host.endsWith(".cdninstagram.com");
  } catch {
    return false;
  }
}
