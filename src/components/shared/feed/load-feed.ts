import "server-only";
import { cacheLife } from "next/cache";
import {
  type FeedPost,
  feedRefreshSeconds,
  type InstagramMedia,
  instagramPosts,
  mergeFeeds,
  type SteamNews,
  steamPosts,
} from "./parse-feed";

const steamApp = 1073970;
const instagramAccount = "17841444851031089";
const perSource = 6;
const requestTimeout = 5000;

// Steam and Instagram do not call this site when something is posted, so the
// server asks each source again after a minute (feedRefreshSeconds).
//
// A stale time under 30 seconds keeps the feed out of every prerender. The
// build has no Instagram token, so a prerendered feed would be Steam only
// until the page was next refreshed.
export const feedLife = { stale: 20, revalidate: feedRefreshSeconds, expire: 60 * 60 };

// Each source is cached on its own and throws when it fails. Next does not
// store a failed call, so a hiccup at one source keeps that source's last
// good list instead of caching an empty one for the next visitors.
export async function loadFeed(): Promise<FeedPost[]> {
  const [steam, instagram] = await Promise.all([
    loadSteam().catch(empty),
    loadInstagram().catch(empty),
  ]);

  return mergeFeeds([steam, instagram]);
}

// Next aborts the sources while it prerenders, since the feed stays out of
// prerenders. That is not a failure, so only the rest is logged. A request
// that runs out of time is a TimeoutError and is logged.
function empty(error: unknown): FeedPost[] {
  if (!(error instanceof Error && error.name === "AbortError")) console.error(error);
  return [];
}

async function loadSteam(): Promise<FeedPost[]> {
  "use cache";
  cacheLife(feedLife);

  // The default list leaves community announcements out.
  const response = await fetch(
    `https://api.steampowered.com/ISteamNews/GetNewsForApp/v2/?appid=${steamApp}&count=${perSource}&maxlength=0&feeds=steam_community_announcements`,
    { cache: "no-store", signal: AbortSignal.timeout(requestTimeout) },
  );
  if (!response.ok) throw new Error(`Steam news ${response.status}`);

  return steamPosts((await response.json()) as SteamNews);
}

async function loadInstagram(): Promise<FeedPost[]> {
  "use cache";
  cacheLife(feedLife);

  const token = process.env.INSTAGRAM_ACCESS_TOKEN;
  if (!token) return [];

  const response = await fetch(
    `https://graph.facebook.com/v27.0/${instagramAccount}/media?fields=id,caption,media_type,media_url,thumbnail_url,permalink,timestamp&limit=${perSource}`,
    {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
      signal: AbortSignal.timeout(requestTimeout),
    },
  );
  if (!response.ok) throw new Error(`Instagram media ${response.status}`);

  return instagramPosts((await response.json()) as InstagramMedia);
}
