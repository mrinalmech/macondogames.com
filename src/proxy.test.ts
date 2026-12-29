import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";
import { proxy } from "./proxy";

function visit(url: string, headers: Record<string, string> = {}) {
  const { host } = new URL(url);
  return proxy(new NextRequest(url, { headers: { host, ...headers } }));
}

function redirect(response: Response) {
  return { status: response.status, location: response.headers.get("location") };
}

describe("proxy", () => {
  it("serves the apex domain as it is", () => {
    const response = visit("https://macondogames.com/press");
    expect(response.headers.get("location")).toBeNull();
    expect(response.headers.get("x-middleware-next")).toBe("1");
  });

  it("sends the old WordPress post to its new address", () => {
    for (const path of ["/2022/04/20/80s-animation-deep-dive", "/2022/04/20/80s-animation-deep-dive/"]) {
      expect(redirect(visit(`https://blog.macondogames.com${path}`))).toEqual({
        status: 301,
        location: "https://macondogames.com/blog/80s-animation-deep-dive",
      });
    }
  });

  it.each(["/", "/category/news/", "/author/admin", "/feed", "/2022/04/"])(
    "sends the old blog index %s to the blog",
    (path) => {
      expect(redirect(visit(`https://blog.macondogames.com${path}`))).toEqual({
        status: 301,
        location: "https://macondogames.com/blog",
      });
    },
  );

  it.each([
    "/?goods/detail/G26636106934",
    "/?goods%2Fdetail%2FG26636106934",
    "/?shop/c/c60551001886/",
    "/?b=48385411",
    "/?m=60571916181",
    "/products/detail/60592541361",
    "/shop/customer/bookmark.php?products/detail/60571511897",
  ])("tells search engines the hacked blog's spam page %s is gone", (path) => {
    const response = visit(`https://blog.macondogames.com${path}`);
    expect(redirect(response)).toEqual({ status: 410, location: null });
  });

  it.each(["/?p=12", "/?m=202204", "/?s=animation", "/?utm_source=steam", "/tag/shop"])(
    "still sends the old blog's own address %s to the blog",
    (path) => {
      expect(redirect(visit(`https://blog.macondogames.com${path}`))).toEqual({
        status: 301,
        location: "https://macondogames.com/blog",
      });
    },
  );

  it("lets old WordPress image files 404 instead of redirecting", () => {
    const response = visit("https://blog.macondogames.com/wp-content/uploads/2022/04/still.png");
    expect(response.headers.get("location")).toBeNull();
  });

  it("moves www to the apex domain, keeping the path and query", () => {
    expect(redirect(visit("https://www.macondogames.com/blog/some-post?ref=steam"))).toEqual({
      status: 301,
      location: "https://macondogames.com/blog/some-post?ref=steam",
    });
  });

  it("reads the host the load balancer forwarded", () => {
    const response = visit("http://10.0.0.5:3000/contact", {
      "x-forwarded-host": "WWW.macondogames.com:443, internal",
    });
    expect(redirect(response)).toEqual({
      status: 301,
      location: "https://macondogames.com/contact",
    });
  });

  // A page's HTML cached under its RSC address would break navigation to it.
  it("sends an RSC address asked for without the rsc header to the plain page", () => {
    expect(redirect(visit("https://macondogames.com/press?_rsc=abc123&ref=steam"))).toEqual({
      status: 307,
      location: "https://macondogames.com/press?ref=steam",
    });
  });

  it("serves an RSC address asked for with the rsc header", () => {
    const response = visit("https://macondogames.com/press?_rsc=abc123", { rsc: "1" });
    expect(response.headers.get("location")).toBeNull();
    expect(response.headers.get("x-middleware-next")).toBe("1");
  });
});
