"use server";

import { createClient, type SanityClient } from "next-sanity";
import { createRateLimit } from "@/lib/guard/rate-limit";
import { clearSite } from "@/sanity/lib/clear-site";
import { dataset, projectId } from "@/sanity/env";

// The Studio's Publish button calls this, so anyone who reads the Studio's
// bundle can call it too. It clears the cache only when the published
// dataset has changed since the last clear, so a caller who is not
// publishing gets nothing for it.

// Content Lake can still return the previous published document for a moment.
const settleMs = 3000;

// Checks per minute on this server. An editor publishes a few times at most.
const allow = createRateLimit({ limit: 30, windowMs: 60 * 1000 });

// A publish, an unpublish, or a delete changes one of these. Comments count
// only once approved, and only by what the pages show of them: a comment
// that waits, or a reply's notifiedAt mark, changes nothing on the site, so
// a visitor who comments and then calls this gets nothing for it either.
const fingerprintQuery = `{
  "count": count(*[_type != "comment"]),
  "latest": *[_type != "comment"] | order(_updatedAt desc)[0]._updatedAt,
  "comments": *[_type == "comment" && status == "approved"] | order(_id) {
    _id, name, website, body, byStudio, "parent": parent._ref
  }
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

// soon: a comment changed. The edge clears after a short wait, which the
// next few approvals join (clear-edge.ts). A post clears it at once.
export async function bustSanityCache({ soon = false }: { soon?: boolean } = {}) {
  if (!allow("publish")) return;

  await new Promise((resolve) => setTimeout(resolve, settleMs));
  if (!(await datasetChanged())) return;
  await clearSite({ soon });
}
