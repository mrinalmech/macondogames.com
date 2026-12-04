import Image from "next/image";
import type { SanityImage } from "@/sanity/types";
import styles from "./blog-image.module.scss";

function keepsFrames(mimeType: string | null) {
  return mimeType === "image/gif" || mimeType === "image/webp";
}

export function BlogImage({
  image,
  priority = false,
  frame = false,
  sizes = "(min-width: 54rem) 45rem, 88vw",
}: {
  image: SanityImage;
  priority?: boolean;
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
      priority={priority}
      // The optimizer flattens animation. GIFs and the animated webp stay whole.
      unoptimized={keepsFrames(asset.mimeType)}
    />
  );
}
