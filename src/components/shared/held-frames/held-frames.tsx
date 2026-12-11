import Image from "next/image";
import type { CSSProperties } from "react";
import styles from "./held-frames.module.scss";
import { type SpriteSheet, sheetStyle, windowStyle } from "./sprite-sheet";
import type { HeldFrame } from "./timeline";

// Each frame shows from its tick for its ticks (frame-delay and frame-hold
// in _motion.scss), so a held frame is one element, not one per tick. Every
// frame is a window on the same sprite sheet, so the whole strip is one
// request.
export function HeldFrames({
  sheet,
  frames,
  first = 0,
  className,
  sizes,
  loading,
  fetchPriority,
}: {
  sheet: SpriteSheet;
  frames: readonly HeldFrame[];
  first?: number;
  className: string;
  // The sheet's sizes (sheetSizes in sprite-sheet.ts).
  sizes?: string;
  loading?: "eager" | "lazy";
  fetchPriority?: "high" | "low" | "auto";
}) {
  return frames.map(({ tile, tick, ticks }) =>
    tile ? (
      <span
        key={tick}
        className={`${styles.window} ${className}`}
        data-hold={ticks > 1 ? ticks : undefined}
        style={{ "--i": first + tick, ...windowStyle(tile) } as CSSProperties}
      >
        <Image
          src={sheet.picture}
          alt=""
          sizes={sizes}
          loading={loading}
          fetchPriority={fetchPriority}
          className={styles.sheet}
          style={sheetStyle(tile, sheet.picture)}
        />
      </span>
    ) : null,
  );
}
