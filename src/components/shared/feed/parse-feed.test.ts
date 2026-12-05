import { describe, expect, it } from "vitest";
import { type FeedPost, instagramPosts, mergeFeeds, steamPosts } from "./parse-feed";

// The studio's real announcement, as the Steam news API returns it.
const launchPost = {
  gid: "1850460852985527",
  title: "The Macondo Games website is live",
  url: "https://steamstore-a.akamaihd.net/news/externalpost/steam_community_announcements/1850460852985527",
  date: 1795700357,
  contents:
    '[p]The new site is up at [url="https://macondogames.com"]https://macondogames.com[/url].[/p][p][/p][p]It has a press kit and a blog. The first blog entry is a deep dive into \'80s animation and explaining how we are incorporating it in the game.[/p][p][/p][p][img src="{STEAM_CLAN_IMAGE}/41373703/2a774e3b834481d06f353961c4f9f8b6fbfcb30d.png"][/img][/p][p]\n[/p][p]\n[/p]',
};

function steamItem(contents: string) {
  return steamPosts({ appnews: { newsitems: [{ ...launchPost, contents }] } })[0];
}

describe("steamPosts", () => {
  it("turns an announcement into a post with plain text and its picture", () => {
    expect(steamPosts({ appnews: { newsitems: [launchPost] } })).toEqual([
      {
        id: "steam-1850460852985527",
        platform: "steam",
        title: "The Macondo Games website is live",
        href: launchPost.url,
        publishedAt: "2026-11-26T13:39:17.000Z",
        excerpt:
          "The new site is up at https://macondogames.com. It has a press kit and a blog. The first blog entry is a deep dive into '80s animation and explaining how we are incorporating it in the game.",
        image:
          "https://clan.fastly.steamstatic.com/images/41373703/2a774e3b834481d06f353961c4f9f8b6fbfcb30d.png",
      },
    ]);
  });

  it("keeps a link's text whatever quotes the url uses", () => {
    expect(steamItem("[url='https://a.example']single[/url] [url=https://b.example]bare[/url]").excerpt).toBe(
      "single bare",
    );
  });

  it("reads a bare [img] tag", () => {
    expect(steamItem("Hi [img]https://cdn.example/shot.png[/img]").image).toBe(
      "https://cdn.example/shot.png",
    );
  });

  it("drops a picture that is not https", () => {
    expect(steamItem("[img]http://cdn.example/shot.png[/img]").image).toBe("");
  });

  it("cuts a long announcement at a word near 240 characters", () => {
    const words = Array.from({ length: 80 }, (_, i) => `word${i}`).join(" ");
    const { excerpt } = steamItem(words);

    expect(excerpt.length).toBeLessThanOrEqual(240);
    expect(excerpt.length).toBeGreaterThan(160);
    expect(words.startsWith(excerpt)).toBe(true);
    expect(words[excerpt.length]).toBe(" ");
  });

  it("cuts mid-word when the only space is too early", () => {
    const text = `short ${"x".repeat(400)}`;
    expect(steamItem(text).excerpt).toBe(text.slice(0, 240));
  });

  it("skips items missing what a post needs", () => {
    const newsitems = [
      { ...launchPost, gid: undefined },
      { ...launchPost, title: "" },
      { ...launchPost, date: undefined },
    ];
    expect(steamPosts({ appnews: { newsitems } })).toEqual([]);
    expect(steamPosts({})).toEqual([]);
  });
});

describe("instagramPosts", () => {
  const photo = {
    id: "1",
    caption: "  Boss fight preview  \nThe castle guardian\n\nwakes up.  ",
    media_type: "IMAGE",
    media_url: "https://scontent.cdninstagram.com/v/photo.jpg",
    permalink: "https://www.instagram.com/p/abc/",
    timestamp: "2026-11-20T10:00:00+0000",
  };

  it("uses the caption's first line as the title and the rest as the excerpt", () => {
    expect(instagramPosts({ data: [photo] })).toEqual([
      {
        id: "instagram-1",
        platform: "instagram",
        title: "Boss fight preview",
        href: "https://www.instagram.com/p/abc/",
        publishedAt: "2026-11-20T10:00:00+0000",
        excerpt: "The castle guardian wakes up.",
        image: "https://scontent.cdninstagram.com/v/photo.jpg",
      },
    ]);
  });

  it("falls back to a title when there is no caption", () => {
    const [post] = instagramPosts({ data: [{ ...photo, caption: undefined }] });
    expect(post.title).toBe("Instagram");
    expect(post.excerpt).toBe("");
  });

  it("shows a video's thumbnail, not the video file", () => {
    const [post] = instagramPosts({
      data: [
        {
          ...photo,
          media_type: "VIDEO",
          media_url: "https://scontent.cdninstagram.com/v/clip.mp4",
          thumbnail_url: "https://scontent.cdninstagram.com/v/clip.jpg",
        },
      ],
    });
    expect(post.image).toBe("https://scontent.cdninstagram.com/v/clip.jpg");
  });

  it("throws on an error body, so the feed falls back to Steam alone", () => {
    expect(() => instagramPosts({ error: { message: "expired token" } })).toThrow();
  });

  it("skips items without a link or a time", () => {
    expect(instagramPosts({ data: [{ ...photo, permalink: undefined }] })).toEqual([]);
  });
});

describe("mergeFeeds", () => {
  function post(platform: FeedPost["platform"], day: number): FeedPost {
    return {
      id: `${platform}-${day}`,
      platform,
      title: "",
      href: "",
      excerpt: "",
      image: "",
      publishedAt: new Date(Date.UTC(2026, 10, day)).toISOString(),
    };
  }

  it("lists newest first, three per platform at most", () => {
    const steam = [1, 3, 5, 7, 9].map((day) => post("steam", day));
    const instagram = [2, 4, 6, 8, 10].map((day) => post("instagram", day));

    expect(mergeFeeds([steam, instagram]).map((p) => p.id)).toEqual([
      "instagram-10",
      "steam-9",
      "instagram-8",
      "steam-7",
      "instagram-6",
      "steam-5",
    ]);
  });

  it("shows at most three posts when one source is down", () => {
    const steam = [1, 2, 3, 4, 5].map((day) => post("steam", day));
    expect(mergeFeeds([steam, []]).map((p) => p.id)).toEqual(["steam-5", "steam-4", "steam-3"]);
  });

  it("lets older posts in when the newest are all from one platform", () => {
    const steam = [20, 21, 22, 23, 24, 25].map((day) => post("steam", day));
    const instagram = [1, 2, 3, 4].map((day) => post("instagram", day));

    expect(mergeFeeds([steam, instagram]).map((p) => p.id)).toEqual([
      "steam-25",
      "steam-24",
      "steam-23",
      "instagram-4",
      "instagram-3",
      "instagram-2",
    ]);
  });
});
