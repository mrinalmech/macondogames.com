"use server";

import { updateTag } from "next/cache";
import { createClient, type SanityClient } from "next-sanity";
import { site } from "@/lib/site";
import { createRateLimit } from "@/lib/guard/rate-limit";
import { sanityCacheTag } from "@/sanity/lib/cache-tag";
import { clearEdge } from "@/sanity/lib/clear-edge";
import { dataset, projectId } from "@/sanity/env";

// The Studio's Publish button calls this, so anyone who reads the Studio's
// bundle can call it too. It clears the cache only when the published
// dataset has changed since the last clear, so a caller who is not
// publishing gets nothing for it.

// Content Lake can still return the previous published document for a moment.
const settleMs = 3000;

// Checks per minute on this server. An editor publishes a few times at most.
const allow = createRateLimit({ limit: 30, windowMs: 60 * 1000 });

// A publish, an unpublish, or a delete changes one of these.
const fingerprintQuery = `{
  "count": count(*),
  "latest": * | order(_updatedAt desc)[0]._updatedAt
}`;

let client: SanityClient | undefined;
// The dataset as of the last clear. Unknown until the first one.
let cleared: string | undefined;

// True when the published dataset differs from the last clear, or when that
// cannot be told. The answer comes from the API, not its CDN, so it is current.
async function datasetChanged() {
  client ??= createClient({
    projectId,
    dataset,
    apiVersion: "2026-11-12",
    useCdn: false,
    perspective: "published",
    token: process.env.SANITY_API_READ_TOKEN,
  });

  try {
    const now = JSON.stringify(await client.fetch(fingerprintQuery));
    if (now === cleared) return false;
    cleared = now;
    return true;
  } catch (error) {
    console.error("Sanity cache: could not read the dataset, so clearing anyway.", error);
    return true;
  }
}

export async function bustSanityCache() {
  if (!allow("publish")) return;

  await new Promise((resolve) => setTimeout(resolve, settleMs));
  if (!(await datasetChanged())) return;
  updateTag(sanityCacheTag);

  // This server is the live site in production, so it also clears the pages
  // CloudFront holds. The request below is how a local publish clears the
  // copy cached on macondogames.com, which then clears CloudFront itself.
  if (process.env.NODE_ENV !== "development") {
    await clearEdge();
    return;
  }
  const secret = process.env.REVALIDATE_SECRET;
  if (!secret) return;

  try {
    const response = await fetch(`${site.url}/api/revalidate`, {
      method: "POST",
      headers: { "x-revalidate-secret": secret },
      cache: "no-store",
    });
    if (!response.ok && response.status !== 404) {
      console.error(`Live site cache was not cleared (${response.status}).`);
    }
  } catch {
    console.error("Live site cache was not cleared.");
  }
}
