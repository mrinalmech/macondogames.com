import "server-only";
import { createClient, type SanityClient } from "next-sanity";
import { dataset, projectId } from "@/sanity/env";

// The client that writes comments. Its token (SANITY_API_WRITE_TOKEN) is an
// Editor token, since Sanity's plan offers no narrower role. It reads past
// the API CDN, so a check (a duplicate, a returning commenter) sees the
// latest comments. Without the token, comments are not stored: local dev
// only logs them, and the live site refuses them.

let client: SanityClient | undefined;

export function commentStore() {
  const token = process.env.SANITY_API_WRITE_TOKEN;
  if (!token) return undefined;

  client ??= createClient({
    projectId,
    dataset,
    apiVersion: "2026-11-12",
    useCdn: false,
    perspective: "published",
    token,
  });
  return client;
}
