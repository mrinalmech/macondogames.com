// Turns Steam and Instagram responses into feed posts and picks the row.
// load-feed.ts does the fetching and caching. This part has no I/O, so it is
// tested on its own against saved responses.

const rowCap = 6;

// How often the server asks Steam and Instagram again, and how often an open
// page asks the server.
export const feedRefreshSeconds = 60;
const platformCap = 3;

export type FeedPlatform = "steam" | "instagram";

export type FeedPost = {
  id: string;
  platform: FeedPlatform;
  title: string;
  href: string;
  publishedAt: string;
  excerpt: string;
  image: string;
};

export type SteamNews = {
  appnews?: {
    newsitems?: Array<{
      gid?: string;
      title?: string;
      url?: string;
      date?: number;
      contents?: string;
    }>;
  };
};

export type InstagramMedia = {
  data?: Array<{
    id?: string;
    caption?: string;
    media_type?: string;
    media_url?: string;
    thumbnail_url?: string;
    permalink?: string;
    timestamp?: string;
  }>;
  error?: unknown;
};

export function steamPosts(body: SteamNews): FeedPost[] {
  return (body.appnews?.newsitems ?? []).flatMap((item) => {
    if (!item.gid || !item.title || !item.url || !item.date) return [];

    const contents = item.contents ?? "";

    return [
      {
        id: `steam-${item.gid}`,
        platform: "steam" as const,
        title: item.title,
        href: item.url,
        publishedAt: new Date(item.date * 1000).toISOString(),
        excerpt: excerpt(steamText(contents)),
        image: steamImage(contents),
      },
    ];
  });
}

export function instagramPosts(body: InstagramMedia): FeedPost[] {
  if (body.error) throw new Error("Instagram media error");

  return (body.data ?? []).flatMap((item) => {
    if (!item.id || !item.permalink || !item.timestamp) return [];
    const copy = instagramCopy(item.caption ?? "");
    // A video's media_url is the file. The picture is the thumbnail.
    const image = item.media_type === "VIDEO" ? item.thumbnail_url : item.media_url;

    return [
      {
        id: `instagram-${item.id}`,
        platform: "instagram" as const,
        title: copy.title,
        href: item.permalink,
        publishedAt: item.timestamp,
        excerpt: copy.excerpt,
        image: https(image ?? ""),
      },
    ];
  });
}

function instagramCopy(caption: string) {
  const trimmed = caption.trim();
  const lineEnd = trimmed.indexOf("\n");
  const title = (lineEnd === -1 ? trimmed : trimmed.slice(0, lineEnd)).trim();
  const rest = lineEnd === -1 ? "" : trimmed.slice(lineEnd + 1);
  return { title: title || "Instagram", excerpt: excerpt(rest) };
}

// Two lines of the tube. The rest of a long description stays on the post.
function excerpt(value: string) {
  const text = value.replace(/\s+/g, " ").trim();
  if (text.length <= 240) return text;
  const cut = text.slice(0, 240);
  const space = cut.lastIndexOf(" ");
  return (space > 160 ? cut.slice(0, space) : cut).trim();
}

function steamText(contents: string) {
  return contents
    .replace(/\[img[\s\S]*?\[\/img\]/gi, " ")
    .replace(/\[url=(?:"[^"]*"|'[^']*'|[^\]]+)\]([\s\S]*?)\[\/url\]/gi, "$1")
    .replace(/\[[^\]]+\]/g, " ");
}

function steamImage(contents: string) {
  const quoted = contents.match(/\[img[^\]\n]*\bsrc="([^"]+)"/i);
  const bare = contents.match(/\[img\]([^[]+)\[\/img\]/i);
  const src = (quoted?.[1] ?? bare?.[1] ?? "").trim();
  return https(src.replaceAll("{STEAM_CLAN_IMAGE}", "https://clan.fastly.steamstatic.com/images"));
}

function https(src: string) {
  return src.startsWith("https://") ? src : "";
}

// Newest first, at most three from one platform, six in all.
export function mergeFeeds(groups: FeedPost[][]) {
  const ranked = groups.flat().sort(
    (a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt),
  );
  const counts: Record<FeedPlatform, number> = { steam: 0, instagram: 0 };
  const posts: FeedPost[] = [];

  for (const post of ranked) {
    if (counts[post.platform] >= platformCap) continue;
    posts.push(post);
    counts[post.platform] += 1;
    if (posts.length === rowCap) break;
  }

  return posts;
}
