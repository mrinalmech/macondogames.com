import "server-only";
import { cacheTag } from "next/cache";
import type { CorpusPost } from "@/lib/chat/corpus";
import { sanityCacheTag } from "@/sanity/lib/cache-tag";
import { cachedSanity } from "@/sanity/lib/live";
import { chatPostsQuery } from "@/sanity/lib/queries";
import { buildLlmsFull, buildLlmsTxt } from "./llms-txt";

// Each file wears the Sanity tag, so a Studio publish rebuilds it, and the
// edge is cleared with the pages. Janice's knowledge pack reads the same
// posts with the same query.
async function loadPosts() {
  const { data } = await cachedSanity({
    query: chatPostsQuery,
    perspective: "published",
    stega: false,
  });
  return (data ?? []) as CorpusPost[];
}

export async function loadLlmsTxt() {
  "use cache";
  cacheTag(sanityCacheTag);
  return buildLlmsTxt(await loadPosts());
}

export async function loadLlmsFull() {
  "use cache";
  cacheTag(sanityCacheTag);
  return buildLlmsFull(await loadPosts());
}
