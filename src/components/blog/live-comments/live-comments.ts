import { useSyncExternalStore } from "react";
import type { PostComment } from "@/sanity/types";

// The approved comments of the post on screen, kept up to date without a
// reload. The page comes with them; while it is open and visible, the thread
// asks the post's comments.json again every minute, and a hidden tab waits
// until it is shown, as the feed does (feed-store.ts). That file is cached at
// the edge with the post, so the asking reaches neither the server nor
// Sanity until a comment changes. The counts under the title and on the
// heading follow the same list.

export const commentsRefreshMs = 60 * 1000;

type Entry = {
  comments: PostComment[] | null;
  fetchedAt: number;
  request: Promise<void> | null;
  timer: ReturnType<typeof setTimeout> | undefined;
  listeners: Set<() => void>;
  askers: number;
};

const entries = new Map<string, Entry>();

function entry(slug: string) {
  let found = entries.get(slug);
  if (!found) {
    found = { comments: null, fetchedAt: 0, request: null, timer: undefined, listeners: new Set(), askers: 0 };
    entries.set(slug, found);
  }
  return found;
}

function emit(at: Entry) {
  for (const listener of at.listeners) listener();
}

function refresh(slug: string, at: Entry) {
  // no-cache: the browser checks with the edge each time instead of keeping
  // its own copy, and an unchanged list comes back as a short 304.
  at.request ??= fetch(`/blog/${encodeURIComponent(slug)}/comments.json`, { cache: "no-cache" })
    .then((response) => {
      if (!response.ok) throw new Error(`Comments ${response.status}`);
      return response.json() as Promise<{ comments: PostComment[] }>;
    })
    .then(({ comments }) => {
      // An unchanged list keeps its object, so nothing on screen redraws.
      if (Array.isArray(comments) && JSON.stringify(comments) !== JSON.stringify(at.comments)) {
        at.comments = comments;
        emit(at);
      }
    })
    // A failed check keeps what is on screen and tries again next time.
    .catch(() => {})
    .finally(() => {
      at.fetchedAt = Date.now();
      at.request = null;
      schedule(slug, at);
    });
}

function schedule(slug: string, at: Entry) {
  clearTimeout(at.timer);
  if (at.askers === 0 || document.visibilityState !== "visible") return;
  at.timer = setTimeout(() => refresh(slug, at), Math.max(0, at.fetchedAt + commentsRefreshMs - Date.now()));
}

// The thread asks. The counts only listen.
function subscriber(slug: string, asks: boolean) {
  return (listener: () => void) => {
    const at = entry(slug);
    at.listeners.add(listener);
    if (!asks) return () => at.listeners.delete(listener);

    const onVisibility = () => schedule(slug, at);
    at.askers += 1;
    // The page's own list is a minute's worth of fresh.
    if (at.fetchedAt === 0) at.fetchedAt = Date.now();
    document.addEventListener("visibilitychange", onVisibility);
    schedule(slug, at);
    return () => {
      at.listeners.delete(listener);
      at.askers -= 1;
      document.removeEventListener("visibilitychange", onVisibility);
      if (at.askers === 0) clearTimeout(at.timer);
    };
  };
}

const subscribers = new Map<string, (listener: () => void) => () => void>();

function subscribeTo(slug: string, asks: boolean) {
  const key = `${asks ? "ask" : "listen"}:${slug}`;
  let found = subscribers.get(key);
  if (!found) {
    found = subscriber(slug, asks);
    subscribers.set(key, found);
  }
  return found;
}

function useLatest(slug: string, asks: boolean) {
  return useSyncExternalStore(
    subscribeTo(slug, asks),
    () => entry(slug).comments,
    () => null,
  );
}

// The comments to show: the page's own until a newer list arrives.
export function useLiveComments(slug: string, initial: PostComment[]) {
  return useLatest(slug, true) ?? initial;
}

// How many comments show. A reply whose comment was taken down does not.
export function shownCount(comments: PostComment[]) {
  const ids = new Set(comments.map((comment) => comment._id));
  return comments.filter((comment) => !comment.parentId || ids.has(comment.parentId)).length;
}

// The post's count, as the page had it until a newer list arrives.
export function useCommentCount(slug: string, initial: number) {
  const latest = useLatest(slug, false);
  return latest ? shownCount(latest) : initial;
}
