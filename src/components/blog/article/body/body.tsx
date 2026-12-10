import {
  PortableText,
  type PortableTextComponents,
  type PortableTextMarkComponentProps,
} from "@portabletext/react";
import type { PortableTextBlock } from "@portabletext/types";
import type { ReactNode } from "react";
import { BlogImage } from "@/components/shared/blog-image/blog-image";
import type { SanityImage, SanityVideo } from "@/sanity/types";
import { BlogVideo } from "./blog-video/blog-video";
import styles from "./body.module.scss";

// The reading column inside the monitor, and half of it for a pair. The
// column tops out at 41rem, inside the 52rem monitor. Below that it is the
// housing (the page less 2.5rem) less its rails, measured at 87vw - 6rem; a
// pair's half is 44vw - 3.75rem.
const columnSizes = "(min-width: 54.5rem) 41rem, calc(87vw - 6rem)";
const halfSizes = "(min-width: 54.5rem) 20rem, calc(44vw - 3.75rem)";
// A clip taller than it is wide stands alone at 22rem (blog-video.module.scss),
// so a phone recording or a chat window doesn't run the column's full width
// and several screens down. The column is narrower than 22rem below 32.5rem.
const tallSizes = "(min-width: 32.5rem) 22rem, calc(87vw - 6rem)";

function isTall(video: SanityVideo) {
  const { width, height } = video.poster ?? {};
  return Boolean(width && height && height > width);
}

type ImageBlock = SanityImage & {
  caption?: string | null;
};

type ImagePairBlock = {
  left?: SanityImage | null;
  right?: SanityImage | null;
  caption?: string | null;
};

type VideoBlock = SanityVideo & {
  caption?: string | null;
};

type VideoPairBlock = {
  left?: SanityVideo | null;
  right?: SanityVideo | null;
  caption?: string | null;
};

type LinkAnnotation = {
  _type: "link";
  href?: string;
};

function LinkMark({ children, value }: PortableTextMarkComponentProps<LinkAnnotation>) {
  const href = value?.href;

  if (!href) return <>{children}</>;

  const external = /^https?:\/\//.test(href);

  return (
    <a
      href={href}
      className={styles.link}
      {...(external ? { target: "_blank", rel: "noreferrer noopener" } : {})}
    >
      {children}
    </a>
  );
}

// A picture or a clip, or a pair side by side, with its caption.
function Figure({
  caption,
  pair = false,
  children,
}: {
  caption?: string | null;
  pair?: boolean;
  children: ReactNode;
}) {
  return (
    <figure className={styles.figure}>
      {pair ? <div className={styles.row}>{children}</div> : children}
      {caption ? (
        <figcaption className={pair ? styles.pairCaption : styles.caption}>{caption}</figcaption>
      ) : null}
    </figure>
  );
}

function hasAsset(image: SanityImage | null | undefined): image is SanityImage {
  return Boolean(image?.asset?.url);
}

function hasClip(video: SanityVideo | null | undefined): video is SanityVideo {
  return Boolean(video?.src);
}

function ImageFigure({ value }: { value: ImageBlock }) {
  if (!hasAsset(value)) return null;

  return (
    <Figure caption={value.caption}>
      <BlogImage image={value} sizes={columnSizes} />
    </Figure>
  );
}

function ImagePair({ value }: { value: ImagePairBlock }) {
  const images = [value.left, value.right].filter(hasAsset);
  if (images.length === 0) return null;

  return (
    <Figure caption={value.caption} pair>
      {images.map((image) => (
        <BlogImage key={image.asset?.url} image={image} sizes={halfSizes} />
      ))}
    </Figure>
  );
}

function VideoFigure({ value }: { value: VideoBlock }) {
  if (!hasClip(value)) return null;

  const tall = isTall(value);

  return (
    <Figure caption={value.caption}>
      <BlogVideo video={value} sizes={tall ? tallSizes : columnSizes} narrow={tall} />
    </Figure>
  );
}

function VideoPair({ value }: { value: VideoPairBlock }) {
  const videos = [value.left, value.right].filter(hasClip);
  if (videos.length === 0) return null;

  return (
    <Figure caption={value.caption} pair>
      {videos.map((video) => (
        <BlogVideo key={video.src} video={video} sizes={halfSizes} />
      ))}
    </Figure>
  );
}

const components: PortableTextComponents = {
  block: {
    normal: ({ children }) => <p className={styles.p}>{children}</p>,
    h2: ({ children }) => <h2 className={styles.h2}>{children}</h2>,
    h3: ({ children }) => <h3 className={styles.h3}>{children}</h3>,
  },
  marks: {
    link: LinkMark,
  },
  types: {
    image: ({ value }) => <ImageFigure value={value as ImageBlock} />,
    imagePair: ({ value }) => <ImagePair value={value as ImagePairBlock} />,
    video: ({ value }) => <VideoFigure value={value as VideoBlock} />,
    videoPair: ({ value }) => <VideoPair value={value as VideoPairBlock} />,
  },
};

export function Body({ value }: { value: PortableTextBlock[] | null }) {
  if (!value?.length) return null;

  return (
    <div className={styles.body}>
      <PortableText value={value} components={components} />
    </div>
  );
}
