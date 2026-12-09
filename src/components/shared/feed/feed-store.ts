import { useSyncExternalStore } from "react";
import { type FeedPost, feedRefreshSeconds } from "./parse-feed";

// The feed is fetched once per visit and kept here, so moving between the
// blog, a post, and the home page shows it at once instead of loading it
// again. While a page with the feed is open and visible, it asks the server
// again every feedRefreshSeconds. A hidden tab waits until it is shown.

const refreshMs = feedRefreshSeconds * 1000;

let posts: FeedPost[] | null = null;
let fetchedAt = 0;
let request: Promise<void> | null = null;
let timer: ReturnType<typeof setTimeout> | undefined;
const listeners = new Set<() => void>();

function emit() {
  for (const listener of listeners) listener();
}

function refresh() {
  request ??= fetch("/api/feed")
    .then((response) => {
      if (!response.ok) throw new Error(`Feed ${response.status}`);
      return response.json() as Promise<FeedPost[]>;
    })
    .then((next) => {
      // An unchanged list keeps its object, so nothing on screen redraws.
      if (JSON.stringify(next) !== JSON.stringify(posts)) {
        posts = next;
        emit();
      }
    })
    // A failed poll keeps what is on screen and tries again next time.
    .catch(() => {})
    .finally(() => {
      fetchedAt = Date.now();
      request = null;
      schedule();
    });
}

// Waits out the rest of the minute since the last fetch, so moving to another
// page does not restart the wait.
function schedule() {
  clearTimeout(timer);
  if (listeners.size === 0 || document.visibilityState !== "visible") return;
  timer = setTimeout(refresh, Math.max(0, fetchedAt + refreshMs - Date.now()));
}

function onVisibility() {
  schedule();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  if (listeners.size === 1) {
    document.addEventListener("visibilitychange", onVisibility);
    if (posts === null && !request) refresh();
    else schedule();
  }

  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) {
      document.removeEventListener("visibilitychange", onVisibility);
      clearTimeout(timer);
    }
  };
}

// The server has no feed. A page that hydrates starts empty, like the server
// render, then shows the feed once it has loaded. A page reached by a client
// navigation shows the kept feed in its first render.
export function useFeed() {
  return useSyncExternalStore(
    subscribe,
    () => posts,
    () => null,
  );
}
