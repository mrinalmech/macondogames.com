// When a post takes comments, and the settings a new comment is held by.
// The post page, its comment form, and the server action all read these,
// so the form closes when the server would refuse it.

export type CommentSettings = {
  autoApprove: boolean;
  maxLinks: number;
  holdWords: string[];
  closeAfterDays: number | null;
};

// The commentSettings document as stored. Any field can be missing, and so
// can the document.
export type StoredCommentSettings = Partial<{
  autoApprove: boolean | null;
  maxLinks: number | null;
  holdWords: (string | null)[] | null;
  closeAfterDays: number | null;
}> | null;

// The same as the schema's initial values (comment-settings.ts).
export const defaultCommentSettings: CommentSettings = {
  autoApprove: true,
  maxLinks: 2,
  holdWords: [],
  closeAfterDays: null,
};

export function readCommentSettings(stored: StoredCommentSettings): CommentSettings {
  return {
    autoApprove: stored?.autoApprove ?? defaultCommentSettings.autoApprove,
    maxLinks: stored?.maxLinks ?? defaultCommentSettings.maxLinks,
    holdWords: (stored?.holdWords ?? [])
      .map((word) => word?.trim().toLowerCase() ?? "")
      .filter(Boolean),
    closeAfterDays: stored?.closeAfterDays ?? null,
  };
}

export type CommentWindow = {
  publishedAt: string;
  allowComments: boolean | null;
  commentsCloseAt: string | null;
};

const dayMs = 24 * 60 * 60 * 1000;

// When the post stops taking comments, as an ISO time, or null if never.
// The earlier of its own date and the settings' days after publishing.
export function commentsCloseAt(post: CommentWindow, settings: CommentSettings) {
  const times: number[] = [];
  if (post.commentsCloseAt) times.push(Date.parse(post.commentsCloseAt));
  if (settings.closeAfterDays) {
    times.push(Date.parse(post.publishedAt) + settings.closeAfterDays * dayMs);
  }
  const valid = times.filter((time) => !Number.isNaN(time));
  return valid.length > 0 ? new Date(Math.min(...valid)).toISOString() : null;
}

// A post takes comments unless it was switched off or has closed. A post
// from before comments existed has no switch, and is open.
export function commentsOpen(
  allowComments: boolean | null,
  closesAt: string | null,
  now = Date.now(),
) {
  if (allowComments === false) return false;
  return !closesAt || now < Date.parse(closesAt);
}
