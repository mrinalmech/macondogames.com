import Image from "next/image";
import type { CSSProperties } from "react";
import type { HeldFrame } from "./timeline";

// Each picture shows from its tick for its ticks (frame-delay and frame-hold
// in _motion.scss), so a held picture is one image, not one per tick.
export function HeldFrames({
  frames,
  first = 0,
  className,
  sizes,
  loading,
  fetchPriority,
}: {
  frames: readonly HeldFrame[];
  first?: number;
  className: string;
  sizes?: string;
  loading?: "eager" | "lazy";
  fetchPriority?: "high" | "low" | "auto";
}) {
  return frames.map((frame) => (
    <Image
      key={frame.tick}
      src={frame.src}
      alt=""
      sizes={sizes}
      loading={loading}
      fetchPriority={fetchPriority}
      className={className}
      data-hold={frame.ticks > 1 ? frame.ticks : undefined}
      style={{ "--i": first + frame.tick } as CSSProperties}
    />
  ));
}
