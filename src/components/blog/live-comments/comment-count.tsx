"use client";

import { useCommentCount } from "./live-comments";

// The count after the date under a post's title, linking to the thread.
// A post with no comments shows nothing there.
export function TitleCommentCount({
  slug,
  initial,
  className,
}: {
  slug: string;
  initial: number;
  className: string;
}) {
  const count = useCommentCount(slug, initial);
  if (count === 0) return null;
  return (
    <>
      {" · "}
      <a href="#comments" className={className}>
        {count} {count === 1 ? "comment" : "comments"}
      </a>
    </>
  );
}

// The count on the thread's heading.
export function HeadingCommentCount({ slug, initial }: { slug: string; initial: number }) {
  const count = useCommentCount(slug, initial);
  return count > 0 ? ` (${count})` : null;
}
