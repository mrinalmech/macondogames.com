import localFont from "next/font/local";
import Link from "next/link";
import { Suspense } from "react";
import { ChromeLetters } from "@/components/shared/chrome-letters/chrome-letters";
import chrome from "@/components/shared/chrome-letters/chrome-letters.module.scss";
import { Feed } from "@/components/shared/feed/feed";
import { Holder } from "@/components/shared/holder/holder";
import { Monitor } from "@/components/shared/monitor/monitor";
import { ReadMore } from "@/components/shared/read-more/read-more";
import { formatPublished } from "@/sanity/lib/format";
import { loadPosts } from "@/sanity/lib/posts";
import styles from "./latest-intel.module.scss";

const commando = localFont({
  src: "../features/commando.ttf",
  variable: "--font-commando",
  adjustFontFallback: false,
  display: "swap",
});

const shown = 2;

// Two across beside the tube, two across above it, then one column.
const cardSizes =
  "(min-width: 72rem) 25rem, (min-width: 64rem) calc((100vw - 25rem) / 2), (min-width: 48rem) calc((100vw - 4rem) / 2), min(28rem, calc(100vw - 2.5rem))";

export async function LatestIntel() {
  const posts = (await loadPosts()).slice(0, shown);

  return (
    <section className={`${styles.latest} ${commando.variable}`} aria-labelledby="latest-intel">
      <div className={styles.inner}>
        <div className={styles.head}>
          <h2 id="latest-intel" className={chrome.heading}>
            <ChromeLetters text="LATEST INTEL" className={styles.letters} />
          </h2>
          <Link href="/blog" className={styles.blogLink}>
            Read the blog
          </Link>
        </div>
        <div className={styles.layout}>
          {posts.length > 0 ? (
            <ul className={styles.posts}>
              {posts.map((post) => (
                <li key={post._id} className={styles.post}>
                  <Monitor
                    image={post.cover}
                    compact
                    sizes={{ bezel: cardSizes, screen: cardSizes }}
                    control={<ReadMore href={`/blog/${post.slug}`} title={post.title} />}
                  >
                    <h3 className={styles.title}>{post.title}</h3>
                    <p className={styles.meta}>
                      <time dateTime={post.publishedAt}>{formatPublished(post.publishedAt)}</time>
                    </p>
                    {post.excerpt ? <p className={styles.excerpt}>{post.excerpt}</p> : null}
                  </Monitor>
                </li>
              ))}
            </ul>
          ) : null}
          <Holder aside>
            {/* The feed refreshes on its own, outside the page cache. */}
            <Suspense fallback={null}>
              <Feed />
            </Suspense>
          </Holder>
        </div>
      </div>
    </section>
  );
}
