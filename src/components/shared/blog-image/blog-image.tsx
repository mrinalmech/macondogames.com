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
  sizes = "(min-width: 54rem) 45rem, 88vw",
}: {
  image: SanityImage;
  preload?: boolean;
  frame?: boolean;
  // Only a framed picture fills its box, so only it reads this.
  sizes?: string;
}) {
  const asset = image.asset;

  if (!asset?.url || !asset.width || !asset.height) return null;

  const gif = asset.mimeType === "image/gif";
  const className = [styles.image, gif ? styles.gif : null, frame ? styles.frame : null]
    .filter(Boolean)
    .join(" ");

  return (
    <Image
      src={asset.url}
      alt={image.alt ?? ""}
      {...(frame
        ? { fill: true as const, sizes }
        : { width: asset.width, height: asset.height })}
      className={className}
      quality={90}
      preload={preload}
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
