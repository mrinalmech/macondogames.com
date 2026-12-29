import { companyLogo, gameLogo, shots } from "@/components/press/kit/assets";
import { commentAnchor } from "@/lib/comments/ids";
import type { Post, PostComment } from "@/sanity/types";
import { site, socialLinks } from "@/lib/site";

// Schema.org data for search engines and AI answer tools, written into each
// page as JSON-LD. The home page describes the studio and its game, the press
// page the game, and each blog post itself, with its approved comments. The facts come from the same
// sources the pages show, so the two cannot drift apart. The home page also
// names the site itself, which search results show beside its pages.

type Thing = { "@type": string; [key: string]: unknown };

const absolute = (path: string) => new URL(path, site.url).href;

const organizationId = `${site.url}/#organization`;
const gameId = `${site.url}/#game`;
const websiteId = `${site.url}/#website`;
const steamUrl = site.featuredGame.steamUrl;

export function webSite(): Thing {
  return {
    "@type": "WebSite",
    "@id": websiteId,
    name: site.name,
    alternateName: site.alternateName,
    url: site.url,
    publisher: { "@id": organizationId },
  };
}

export function organization(): Thing {
  return {
    "@type": "Organization",
    "@id": organizationId,
    name: site.name,
    alternateName: site.alternateName,
    legalName: site.legalName,
    description: site.studio,
    foundingDate: site.founded,
    address: { "@type": "PostalAddress", addressCountry: "IN" },
    url: site.url,
    email: site.email,
    logo: {
      "@type": "ImageObject",
      url: absolute(companyLogo.src),
      width: companyLogo.width,
      height: companyLogo.height,
    },
    // The footer lists the game's Steam page among the studio's profiles, but
    // it is the game's page, so the game claims it instead.
    sameAs: socialLinks.map((link) => link.href).filter((href) => href !== steamUrl),
  };
}

export function videoGame(): Thing {
  return {
    "@type": "VideoGame",
    "@id": gameId,
    name: site.featuredGame.title,
    description: site.featuredGame.description,
    genre: ["Run and gun", "Platformer"],
    gamePlatform: "PC",
    url: steamUrl,
    sameAs: [steamUrl],
    image: [gameLogo.src, ...shots.map((shot) => shot.src)].map(absolute),
    author: { "@id": organizationId },
    publisher: { "@id": organizationId },
  };
}

// An approved comment. A reply names the comment it answers.
function comment(entry: PostComment, url: string): Thing {
  return {
    "@type": "Comment",
    "@id": `${url}#${commentAnchor(entry._id)}`,
    url: `${url}#${commentAnchor(entry._id)}`,
    text: entry.body,
    dateCreated: entry.createdAt,
    author: entry.byStudio
      ? { "@id": organizationId }
      : { "@type": "Person", name: entry.name },
    parentItem: entry.parentId ? { "@id": `${url}#${commentAnchor(entry.parentId)}` } : undefined,
  };
}

export function blogPosting(post: Post): Thing {
  const url = `${site.url}/blog/${post.slug}`;
  const cover = post.cover?.asset;
  const ids = new Set(post.comments.map((entry) => entry._id));
  // A reply whose comment was taken down is not shown, so it is left out.
  const comments = post.comments.filter((entry) => !entry.parentId || ids.has(entry.parentId));

  return {
    "@type": "BlogPosting",
    "@id": `${url}#post`,
    mainEntityOfPage: url,
    url,
    headline: post.title,
    description: post.excerpt ?? undefined,
    datePublished: post.publishedAt,
    dateModified: post.updatedAt ?? undefined,
    author: post.postedBy
      ? { "@type": "Person", name: post.postedBy, worksFor: { "@id": organizationId } }
      : { "@id": organizationId },
    publisher: { "@id": organizationId },
    image: cover?.url
      ? {
          "@type": "ImageObject",
          url: cover.url,
          width: cover.width ?? undefined,
          height: cover.height ?? undefined,
        }
      : undefined,
    commentCount: comments.length,
    comment: comments.length > 0 ? comments.map((entry) => comment(entry, url)) : undefined,
  };
}

// One document per page. Every node it refers to by @id is in its graph.
export function graph(...things: Thing[]) {
  return { "@context": "https://schema.org", "@graph": things };
}

// The text of a <script type="application/ld+json">. A post's title could hold
// "</script>", so < is escaped. JSON.stringify leaves undefined fields out.
export function jsonLd(data: unknown) {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}
