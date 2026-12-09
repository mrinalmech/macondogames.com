import Image from "next/image";
import type { SanityImage } from "@/sanity/types";
import styles from "./blog-image.module.scss";

function keepsFrames(mimeType: string | null) {
  return mimeType === "image/gif" || mimeType === "image/webp";
}

export function BlogImage({
  image,
  preload = false,
  frame = false,
  sizes,
}: {
  image: SanityImage;
  preload?: boolean;
  frame?: boolean;
  // The width the layout paints. Without it the browser fetches the file at
  // its full width, however small the picture shows.
  sizes: string;
}) {
  const asset = image.asset;

  if (!asset?.url || !asset.width || !asset.height) return null;

  const gif = asset.mimeType === "image/gif";
  // A first-view picture with a preview is not waited on by its frame, so it
  // must not take bandwidth from the pieces that are. It still loads at once,
  // behind them, instead of preloading ahead of them.
  const loading = !preload
    ? {}
    : asset.lqip
      ? { loading: "eager" as const, fetchPriority: "low" as const }
      : { preload: true };
  const className = [styles.image, gif ? styles.gif : null, frame ? styles.frame : null]
    .filter(Boolean)
    .join(" ");

  return (
    <Image
      src={asset.url}
      alt={image.alt ?? ""}
      {...(frame ? { fill: true as const } : { width: asset.width, height: asset.height })}
      sizes={sizes}
      className={className}
      quality={90}
      {...loading}
      // The optimizer flattens animation. GIFs and the animated webp stay whole.
      unoptimized={keepsFrames(asset.mimeType)}
      // The blurred preview stands in while the file loads, so a frame around
      // this picture need not wait for it (see frame-reveal.ts).
      {...(asset.lqip
        ? { placeholder: "blur" as const, blurDataURL: asset.lqip, "data-preview": "" }
        : {})}
    />
  );
}
