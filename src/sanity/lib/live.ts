import "server-only";
import { cacheTag } from "next/cache";
import { createClient } from "next-sanity";
import { defineLive, type StrictDefinedFetchType } from "next-sanity/live";
import { sanityCacheTag } from "@/sanity/lib/cache-tag";
import { dataset, projectId } from "@/sanity/env";

const token = process.env.SANITY_API_READ_TOKEN;

if (!token) {
  throw new Error("Missing SANITY_API_READ_TOKEN");
}

// The token goes on the client as well as below: defineLive sends
// serverToken only with drafts, and comments, whose IDs are private
// (lib/comments/ids.ts), are served to published reads only with a token.
const client = createClient({
  projectId,
  dataset,
  apiVersion: "2026-11-12",
  useCdn: true,
  perspective: "published",
  token,
});

const live = defineLive({
  client,
  serverToken: token,
  // The site never enters draft mode, so the browser never needs to read
  // drafts. With the token here, a draft-mode route added later would hand
  // it to every visitor.
  browserToken: false,
  strict: true,
});

export const { sanityFetch, SanityLive } = live;

export const cachedSanity: StrictDefinedFetchType = async (options) => {
  "use cache";
  cacheTag(sanityCacheTag);
  return sanityFetch(options);
};
