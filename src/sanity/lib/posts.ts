import type { PortableTextBlock } from "@portabletext/types";
import { loadImageAssets, type StoredAsset } from "@/sanity/lib/images";
import { cachedSanity } from "@/sanity/lib/live";
import { readCommentSettings, type StoredCommentSettings } from "@/lib/comments/rules";
import {
  commentSettingsQuery,
  postCommentsQuery,
  postQuery,
  postsQuery,
  postPathsQuery,
} from "@/sanity/lib/queries";
import type { Post, PostCard, PostComment, SanityAsset, SanityImage, SanityVideo } from "@/sanity/types";

type ImageRef = {
  alt: string | null;
  asset: { _ref: string } | null;
};

type RawCard = Omit<PostCard, "cover"> & {
  cover: ImageRef | null;
};

type RawPost = Omit<Post, "cover" | "body" | "comments"> & {
  cover: ImageRef | null;
  body: PortableTextBlock[] | null;
  comments: Post["comments"] | null;
};

type VideoRef = Omit<SanityVideo, "poster"> & {
  poster: ImageRef | null;
};

type ImageBlock = PortableTextBlock & {
  asset?: { _ref?: string } | null;
  left?: ImageRef | null;
  right?: ImageRef | null;
};

type VideoBlock = PortableTextBlock &
  Partial<VideoRef> & {
    left?: VideoRef | null;
    right?: VideoRef | null;
  };

function assetMap(assets: StoredAsset[]) {
  return new Map<string, SanityAsset>(assets.map(({ _id, ...asset }) => [_id, asset]));
}

function resolved(ref: string | null | undefined, assets: Map<string, SanityAsset>) {
  if (!ref) return null;
  return assets.get(ref) ?? null;
}

function hydrateImage(image: ImageRef | null, assets: Map<string, SanityAsset>): SanityImage | null {
  if (!image) return null;

  return {
    alt: image.alt,
    asset: resolved(image.asset?._ref, assets),
  };
}

function hydrateVideo(video: VideoRef | null, assets: Map<string, SanityAsset>): SanityVideo | null {
  if (!video) return null;

  return {
    description: video.description ?? null,
    src: video.src ?? null,
    poster: resolved(video.poster?.asset?._ref, assets),
  };
}

function refsInBody(body: PortableTextBlock[] | null) {
  const ids: Array<string | null | undefined> = [];

  for (const block of body ?? []) {
    const image = block as ImageBlock;
    if (image._type === "image") ids.push(image.asset?._ref);
    if (image._type === "imagePair") {
      ids.push(image.left?.asset?._ref, image.right?.asset?._ref);
    }
    const video = block as VideoBlock;
    if (video._type === "video") ids.push(video.poster?.asset?._ref);
    if (video._type === "videoPair") {
      ids.push(video.left?.poster?.asset?._ref, video.right?.poster?.asset?._ref);
    }
  }

  return ids;
}

function hydrateBody(body: PortableTextBlock[] | null, assets: Map<string, SanityAsset>) {
  if (!body) return null;

  return body.map((block) => {
    const image = block as ImageBlock;
    if (image._type === "image") {
      return { ...image, asset: resolved(image.asset?._ref, assets) };
    }
    if (image._type === "imagePair") {
      return {
        ...image,
        left: hydrateImage(image.left ?? null, assets),
        right: hydrateImage(image.right ?? null, assets),
      };
    }
    const video = block as VideoBlock;
    if (video._type === "video") {
      return { ...video, poster: resolved(video.poster?.asset?._ref, assets) };
    }
    if (video._type === "videoPair") {
      return {
        ...video,
        left: hydrateVideo(video.left ?? null, assets),
        right: hydrateVideo(video.right ?? null, assets),
      };
    }
    return block;
  });
}

export async function loadPosts() {
  const { data } = await cachedSanity({
    query: postsQuery,
    perspective: "published",
    stega: false,
  });

  const cards = (data ?? []) as RawCard[];
  const assets = assetMap(
    await loadImageAssets(cards.map((card) => card.cover?.asset?._ref)),
  );

  return cards.map(
    (card): PostCard => ({
      ...card,
      cover: hydrateImage(card.cover, assets),
    }),
  );
}

export async function loadPost(slug: string) {
  const { data } = await cachedSanity({
    query: postQuery,
    params: { slug },
    perspective: "published",
    stega: false,
  });

  const post = (data ?? null) as RawPost | null;
  if (!post) return null;

  const assets = assetMap(
    await loadImageAssets([post.cover?.asset?._ref, ...refsInBody(post.body)]),
  );

  return {
    ...post,
    cover: hydrateImage(post.cover, assets),
    body: hydrateBody(post.body, assets),
    comments: post.comments ?? [],
  } as Post;
}

// A post's approved comments, or null for no such post. Cached with the
// posts, so a comment's change rebuilds them with the page.
export async function loadPostComments(slug: string) {
  const { data } = await cachedSanity({
    query: postCommentsQuery,
    params: { slug },
    perspective: "published",
    stega: false,
  });

  const post = (data ?? null) as { comments: PostComment[] | null } | null;
  return post ? (post.comments ?? []) : null;
}

// The rules for new comments. Cached with the posts, so a change in the
// Studio reaches the pages when it is published.
export async function loadCommentSettings() {
  const { data } = await cachedSanity({
    query: commentSettingsQuery,
    perspective: "published",
    stega: false,
  });

  return readCommentSettings((data ?? null) as StoredCommentSettings);
}

// Every post's slug and last publish, for the sitemap and the static post pages.
export async function loadPostPaths() {
  const { data } = await cachedSanity({
    query: postPathsQuery,
    perspective: "published",
    stega: false,
  });

  return (data ?? []) as { slug: string; updatedAt: string }[];
}
