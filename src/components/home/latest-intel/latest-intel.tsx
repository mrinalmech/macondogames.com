import Link from "next/link";
import { ChromeLetters } from "@/components/shared/chrome-letters/chrome-letters";
import chrome from "@/components/shared/chrome-letters/chrome-letters.module.scss";
import { Feed } from "@/components/shared/feed/feed";
import { Holder } from "@/components/shared/holder/holder";
import { Monitor } from "@/components/shared/monitor/monitor";
import { ReadMore } from "@/components/shared/read-more/read-more";
import { formatPublished } from "@/sanity/lib/format";
import { loadPosts } from "@/sanity/lib/posts";
import styles from "./latest-intel.module.scss";

const shown = 2;

// These monitors are smaller than the blog's, so the Read more face paints
// at most about 162px wide here.
const faceWidth = "11rem";

// Two across beside the tube, two across above it, then one column. The
// cover's screen is 88% of the bezel (monitor.tsx).
const cardSizes = {
  bezel:
    "(min-width: 72rem) 25rem, (min-width: 64rem) calc((100vw - 25rem) / 2), (min-width: 48rem) calc((100vw - 4rem) / 2), min(28rem, calc(100vw - 2.5rem))",
  screen:
    "(min-width: 72rem) 22rem, (min-width: 64rem) calc(44vw - 11rem), (min-width: 48rem) calc(44vw - 1.75rem), min(24.75rem, calc(88vw - 2.25rem))",
};

export async function LatestIntel() {
  const posts = (await loadPosts()).slice(0, shown);

  return (
    <section className={styles.latest} aria-labelledby="latest-intel">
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
                    sizes={cardSizes}
                    control={<ReadMore href={`/blog/${post.slug}`} title={post.title} faceWidth={faceWidth} />}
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
            {/* Loaded once per visit in the browser, then kept up to date. */}
            <Feed />
          </Holder>
        </div>
      </div>
    </section>
  );
}
