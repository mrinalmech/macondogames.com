import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

const apex = "https://macondogames.com";

// The one WordPress permalink. Every other path on the blog host is an
// index of that same post: home, category, tags, author, dates, and the feed.
const legacyPost = "/2022/04/20/80s-animation-deep-dive";

// The old WordPress blog was hacked to serve fake shop pages, and Google
// still knows about hundreds of thousands of them: /products/detail/605…,
// ?goods/detail/G266…, and ?b=101833711 under many letters. WordPress's own
// numbered addresses (?p=12, ?m=202204) are shorter than seven digits.
const spamPath = /^\/(?:goods|products|shop)(?:\/|$)/i;
const spamQuery = /^\?(?:(?:goods|products|shop)(?:\/|%2F)|[a-z]=\d{7})/i;

function hostname(request: NextRequest) {
  const forwarded = request.headers.get("x-forwarded-host") ?? request.headers.get("host") ?? "";
  return forwarded.split(",")[0].trim().split(":")[0].toLowerCase();
}

export function proxy(request: NextRequest) {
  const host = hostname(request);
  const path = request.nextUrl.pathname.replace(/\/+$/, "") || "/";

  if (host === "blog.macondogames.com") {
    // Old image files have no page. Let them 404 instead of returning HTML.
    if (path.startsWith("/wp-content")) return NextResponse.next();

    // Gone, not redirected, so Google drops them instead of reading them as
    // old addresses of /blog.
    if (spamPath.test(path) || spamQuery.test(request.nextUrl.search)) {
      return new NextResponse("Gone", { status: 410 });
    }

    const target =
      path === legacyPost ? `${apex}/blog/80s-animation-deep-dive` : `${apex}/blog`;
    return NextResponse.redirect(target, 301);
  }

  if (host === "www.macondogames.com") {
    const target = new URL(request.nextUrl.pathname + request.nextUrl.search, apex);
    return NextResponse.redirect(target, 301);
  }

  // CloudFront keys pages on the query string, not on the headers that tell
  // Next to send the page's RSC payload instead of its HTML. Next tags each
  // payload's address with an _rsc parameter for that reason, but it answers
  // an _rsc address without the rsc header with HTML. Cached, that HTML would
  // then answer every navigation to the page. Send such a request to the
  // plain address, which is not cached because a redirect has no lifetime.
  if (request.nextUrl.searchParams.has("_rsc") && !request.headers.has("rsc")) {
    const target = request.nextUrl.clone();
    target.searchParams.delete("_rsc");
    return NextResponse.redirect(target, 307);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
