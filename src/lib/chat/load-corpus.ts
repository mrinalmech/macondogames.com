import "server-only";
import { cacheTag } from "next/cache";
import { sanityCacheTag } from "@/sanity/lib/cache-tag";
import { cachedSanity } from "@/sanity/lib/live";
import { chatPostsQuery } from "@/sanity/lib/queries";
import { buildCorpus, type CorpusPost } from "./corpus";

// Wears the Sanity tag, so publishing a post rebuilds the pack, and the next
// question Janice answers knows about it.
export async function loadCorpus() {
  "use cache";
  cacheTag(sanityCacheTag);

  const { data } = await cachedSanity({
    query: chatPostsQuery,
    perspective: "published",
    stega: false,
  });

  return buildCorpus((data ?? []) as CorpusPost[]);
}
