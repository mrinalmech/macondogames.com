import { useSyncExternalStore } from "react";

// What this browser remembers about comments. The pages are cached for
// everyone, so a comment waiting for approval exists only here: the browser
// that posted it keeps a copy and shows it to its writer until the studio
// decides. Nothing here is a cookie, so the edge never sees it. The server
// render has none of it, and the browser adds it after hydration.

// A comment as its writer sees it right after posting.
export type PostedComment = {
  id: string;
  postId: string;
  parentId: string | null;
  name: string;
  body: string;
  createdAt: string;
  // Went up at once. It shows for everyone once the page is rebuilt.
  approved: boolean;
};

// The name and email kept when the visitor ticks "Remember me".
export type Author = { name: string; email: string };

const postedKey = "comments-posted";
const authorKey = "comment-author";

// A comment the studio has not reached by then is let go.
const keepMs = 30 * 24 * 60 * 60 * 1000;

const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  // Another tab posting or forgetting a comment.
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

function raw(key: string) {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

// Storage can be full or switched off. The comment is posted either way.
function write(key: string, value: unknown) {
  try {
    if (value === null) window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, JSON.stringify(value));
  } catch {}
  for (const listener of listeners) listener();
}

function parse<T>(text: string | null): T | null {
  try {
    return text ? (JSON.parse(text) as T) : null;
  } catch {
    return null;
  }
}

function postedFrom(text: string | null, now = Date.now()) {
  const list = parse<PostedComment[]>(text);
  if (!Array.isArray(list)) return [];
  return list.filter(
    (comment) =>
      typeof comment?.id === "string" &&
      typeof comment.postId === "string" &&
      now - Date.parse(comment.createdAt) < keepMs,
  );
}

function allPosted() {
  return postedFrom(raw(postedKey));
}

// Every comment this browser has posted, or kept a copy of, during this
// visit: once one is approved it leaves storage, but it is not news to its
// writer when the open page picks it up (thread.tsx).
const seenHere = new Set<string>();

export function postedHere(id: string) {
  return seenHere.has(id);
}

export function savePosted(comment: PostedComment) {
  seenHere.add(comment.id);
  write(postedKey, [...allPosted().filter((entry) => entry.id !== comment.id), comment]);
}

export function forgetPosted(ids: string[]) {
  if (ids.length === 0) return;
  const gone = new Set(ids);
  const before = allPosted();
  const kept = before.filter((comment) => !gone.has(comment.id));
  if (kept.length === before.length) return;
  write(postedKey, kept.length > 0 ? kept : null);
}

// useSyncExternalStore needs the same answer until storage changes, so each
// snapshot is kept with the text it came from.
const noPosted: PostedComment[] = [];
const postedCache = new Map<string, { text: string | null; list: PostedComment[] }>();

function postedSnapshot(postId: string) {
  const text = raw(postedKey);
  const cached = postedCache.get(postId);
  if (cached && cached.text === text) return cached.list;
  const list = postedFrom(text).filter((comment) => comment.postId === postId);
  for (const comment of list) seenHere.add(comment.id);
  postedCache.set(postId, { text, list: list.length > 0 ? list : noPosted });
  return postedCache.get(postId)!.list;
}

// The comments this browser posted on one post.
export function usePosted(postId: string) {
  return useSyncExternalStore(
    subscribe,
    () => postedSnapshot(postId),
    () => noPosted,
  );
}

function authorFrom(text: string | null): Author | null {
  const author = parse<Partial<Author>>(text);
  return author && typeof author.name === "string" && typeof author.email === "string"
    ? { name: author.name, email: author.email }
    : null;
}

let authorCache: { text: string | null; author: Author | null } = { text: null, author: null };

function authorSnapshot() {
  const text = raw(authorKey);
  if (text !== authorCache.text) authorCache = { text, author: authorFrom(text) };
  return authorCache.author;
}

// The remembered author, or null. Read once, when a form mounts in the
// browser (comment-form.tsx), so saving it on a send leaves the form be.
export function readAuthor() {
  return authorSnapshot();
}

const never = () => () => {};

// False in the server render and the hydration that matches it, then true.
export function useHydrated() {
  return useSyncExternalStore(
    never,
    () => true,
    () => false,
  );
}

export function saveAuthor(author: Author | null) {
  write(authorKey, author);
}
