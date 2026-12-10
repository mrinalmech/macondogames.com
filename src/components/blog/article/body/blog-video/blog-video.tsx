"use client";

import Image from "next/image";
import { useEffect, useRef } from "react";
import type { SanityVideo } from "@/sanity/types";
import styles from "./blog-video.module.scss";
import { reducedMotionQuery } from "@/lib/reduced-motion";

// A clip that replaced a GIF. It downloads nothing until it nears the
// viewport, plays muted and looping while it is there, and pauses once it
// leaves. Under reduced motion it never plays: the poster stands in for it.
export function BlogVideo({
  video,
  sizes,
  narrow = false,
}: {
  video: SanityVideo;
  sizes: string;
  narrow?: boolean;
}) {
  const clipRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const clip = clipRef.current;
    if (!clip) return;

    const reduce = window.matchMedia(reducedMotionQuery);
    let near = false;
    const sync = () => {
      // Muted is a property, which React leaves unset in the server's markup.
      // A browser only autoplays a muted clip.
      clip.muted = true;
      if (near && !reduce.matches) void clip.play().catch(() => undefined);
      else clip.pause();
    };
    const observer = new IntersectionObserver(
      ([entry]) => {
        near = entry.isIntersecting;
        sync();
      },
      { rootMargin: "200px 0px" },
    );

    observer.observe(clip);
    reduce.addEventListener("change", sync);
    return () => {
      observer.disconnect();
      reduce.removeEventListener("change", sync);
    };
  }, []);

  const poster = video.poster;
  if (!video.src || !poster?.url || !poster.width || !poster.height) return null;

  return (
    // The clip has no controls, so it reads as a picture: the description is
    // its alt text.
    <span
      className={narrow ? `${styles.clip} ${styles.narrow}` : styles.clip}
      style={{ aspectRatio: `${poster.width} / ${poster.height}` }}
      {...(video.description
        ? { role: "img", "aria-label": video.description }
        : { "aria-hidden": true })}
    >
      <Image
        src={poster.url}
        alt=""
        fill
        sizes={sizes}
        className={styles.poster}
        {...(poster.lqip ? { placeholder: "blur" as const, blurDataURL: poster.lqip } : {})}
      />
      {/* No poster attribute: the picture under the clip is the poster, and
          the clip paints nothing until its first frame. */}
      <video
        ref={clipRef}
        className={styles.video}
        width={poster.width}
        height={poster.height}
        muted
        loop
        playsInline
        preload="none"
      >
        <source src={video.src} type="video/mp4" />
      </video>
    </span>
  );
}
