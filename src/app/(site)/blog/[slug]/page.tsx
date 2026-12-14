import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Article } from "@/components/blog/article/article";
import { BlogTitle } from "@/components/blog/blog-title/blog-title";
import { Comments } from "@/components/blog/comments/comments";
import { Feed } from "@/components/shared/feed/feed";
import { Holder } from "@/components/shared/holder/holder";
import { JsonLd } from "@/components/shared/json-ld/json-ld";
import { site } from "@/lib/site";
import { blogPosting, graph, organization } from "@/lib/structured-data";
import { loadCommentSettings, loadPost, loadPostPaths } from "@/sanity/lib/posts";
import styles from "@/app/(site)/blog/blog-shell.module.scss";

// The slug decides whether this is an article or a 404, so the route waits
// for it instead of streaming a shell first.
export const instant = false;

export async function generateStaticParams() {
  const posts = await loadPostPaths();

  return posts.map(({ slug }) => ({ slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const post = await loadPost(slug);

  if (!post) return { title: "Blog" };

  const description = post.excerpt ?? undefined;
  const cover = post.cover?.asset?.url;

  return {
    title: post.title,
    description,
    alternates: { canonical: `/blog/${post.slug}` },
    // This replaces the layout's openGraph whole, so it repeats the site's
    // fields. Without a cover the layout's share picture stays.
    openGraph: {
      type: "article",
      siteName: site.name,
      locale: "en_US",
      title: post.title,
      description,
      url: `/blog/${post.slug}`,
      publishedTime: post.publishedAt,
      modifiedTime: post.updatedAt ?? undefined,
      ...(cover && {
        // Sanity's CDN crops to the size every network shows, as a JPEG, so a
        // GIF cover shares its first frame.
        images: [
          {
            url: `${cover}?w=1200&h=630&fit=crop&fm=jpg`,
            width: 1200,
            height: 630,
            alt: post.cover?.alt ?? "",
          },
        ],
      }),
    },
  };
}

export default async function BlogPostPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const [post, commentSettings] = await Promise.all([loadPost(slug), loadCommentSettings()]);

  if (!post) notFound();

  return (
    <main className="flex flex-1 flex-col">
      <JsonLd data={graph(blogPosting(post), organization())} />
      <article className={styles.page} data-floor>
        <div className={styles.inner}>
          <BlogTitle />
          <div className={styles.layout}>
            <div className={styles.column}>
              <Article post={post} />
              <Comments post={post} settings={commentSettings} />
            </div>
            <Holder preload className={styles.tube}>
              {/* Loaded once per visit in the browser, then kept up to date. */}
              <Feed />
            </Holder>
          </div>
        </div>
      </article>
    </main>
  );
}
