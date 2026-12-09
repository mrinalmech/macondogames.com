import "server-only";
import { cacheLife } from "next/cache";
import {
  type FeedPost,
  type InstagramMedia,
  instagramPosts,
  mergeFeeds,
  type SteamNews,
  steamPosts,
} from "./parse-feed";

const steamApp = 1073970;
const instagramAccount = "17841444851031089";
const perSource = 6;

// Steam and Instagram do not call this site when something is posted.
// The page cache lasts until Sanity changes. A stale time of 5 minutes is
// long enough to freeze this list into that page, so a new post stays missing.
// Under 5 minutes, the list stays out of that page and is fetched on its own.
// The server asks each source again after a minute.
export async function loadFeed(): Promise<FeedPost[]> {
  "use cache";
  cacheLife({ stale: 60, revalidate: 60, expire: 60 * 60 });

  const [steam, instagram] = await Promise.all([
    loadSteam().catch(empty),
    loadInstagram().catch(empty),
  ]);

  return mergeFeeds([steam, instagram]);
}

function empty(error: unknown): FeedPost[] {
  console.error(error);
  return [];
}

async function loadSteam(): Promise<FeedPost[]> {
  // The default list leaves community announcements out.
  const response = await fetch(
    `https://api.steampowered.com/ISteamNews/GetNewsForApp/v2/?appid=${steamApp}&count=${perSource}&maxlength=0&feeds=steam_community_announcements`,
    { cache: "no-store" },
  );
  if (!response.ok) throw new Error(`Steam news ${response.status}`);

  return steamPosts((await response.json()) as SteamNews);
}

async function loadInstagram(): Promise<FeedPost[]> {
  const token = process.env.INSTAGRAM_ACCESS_TOKEN;
  if (!token) return [];

  const response = await fetch(
    `https://graph.facebook.com/v27.0/${instagramAccount}/media?fields=id,caption,media_type,media_url,thumbnail_url,permalink,timestamp&limit=${perSource}`,
    {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
    },
  );
  if (!response.ok) throw new Error(`Instagram media ${response.status}`);

  return instagramPosts((await response.json()) as InstagramMedia);
}
