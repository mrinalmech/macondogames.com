import type { PortableTextBlock } from "@portabletext/types";

export type SanityAsset = {
  url: string | null;
  mimeType: string | null;
  width: number | null;
  height: number | null;
  // Sanity's blurred 20px preview, as a data URL. Painted while the file loads.
  lqip: string | null;
};

export type SanityImage = {
  alt: string | null;
  asset: SanityAsset | null;
};

export type SanityVideo = {
  description: string | null;
  // The MP4 on Sanity's CDN.
  src: string | null;
  poster: SanityAsset | null;
};

export type PostCard = {
  _id: string;
  title: string;
  slug: string;
  publishedAt: string;
  excerpt: string | null;
  postedBy: string | null;
  cover: SanityImage | null;
};

export type Post = PostCard & {
  // Sanity's _updatedAt: the last publish.
  updatedAt: string | null;
  body: PortableTextBlock[] | null;
};
