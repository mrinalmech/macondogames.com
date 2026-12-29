# Architecture

The site is one Next.js 16 app in a container in Mumbai, behind CloudFront. Most of the world is a long way from Mumbai, so nearly every decision here aims at one thing: **a visitor should be answered by the edge, not the origin.**

```mermaid
flowchart TB
  V([Visitor]) --> WAF

  subgraph CloudFront
    WAF["WAF<br/>core rules · 2,000 req / 5 min"]
    FN["Viewer-request function<br/>empties cookies on GET/HEAD"]
    D["Default behavior<br/>UseOriginCacheControlHeaders-QueryStrings"]
    S["/_next/static/*<br/>CachingOptimized"]
    I["/_next/image*<br/>Amplify-ImageOptimization"]
    A["/api/* and /admin*<br/>CachingDisabled"]
    WAF --> FN --> D
    WAF --> S & I & A
  end

  D & S & I & A --> O["Lightsail container service<br/>Next.js 16 · Node 22 · ap-south-1<br/>Micro: 0.25 vCPU, 1 GB"]
```

## Pages are prerendered whole

The app uses `cacheComponents`, and every page is prerendered complete and sent with an `s-maxage`. CloudFront's free plan has no custom cache policies, so the default behavior uses the managed `UseOriginCacheControlHeaders-QueryStrings` policy and simply follows what the origin says.

The catch is that a single request-time hole anywhere on a page – `connection()`, a read of headers or cookies, a client hook that suspends – makes Next send the whole page `private, no-store`, and then every visitor waits on Mumbai. So the shared layout is kept free of them:

- The footer's copyright year is cached until New Year (`footer/year-life.ts`) instead of read at request time.
- The Steam and Instagram feed is never prerendered (the build has no Instagram token). The browser fetches it from `/api/feed` once per visit and keeps it in a store, so it doesn't punch a hole in the page.
- Blog comments are prerendered with their post. A comment that is still waiting for approval shows only to the browser that posted it, which keeps a copy in `localStorage` and asks `/api/comments/status` about it after hydration. A post that closes on a date keeps its open answer cached until that moment, so the page is rebuilt without its form when it closes.
- Anything that varies per visitor before the first paint – the cookie answer, whether a visit landed below the hero, which frames are still loading – is done by small scripts inlined in `<head>` (`src/lib/first-paint`), not on the server.

Only the catch-all 404 keeps a hole, in `[...missing]/not-found.tsx`, so it renders on the server with a real 404 status.

`site.spec.ts` requests every page in the route list and fails if any of them comes back without an `s-maxage`.

## Clearing the cache

The edge keeps a page until its `s-maxage`, so both kinds of change clear it explicitly:

- **A deploy.** `deploy.yml` invalidates `/*` after the rollout, with its own IAM role.
- **A Studio publish.** The custom Publish action calls `bustSanityCache`, which revalidates the `"sanity"` cache tag on the server and creates a CloudFront invalidation (`src/sanity/lib/clear-edge.ts`). The IAM user behind it can only create invalidations on this one distribution. Since `bustSanityCache` is a server action anyone could call, it only clears when the published dataset has actually changed since its last clear. A publish from the local Studio only clears the local server, so `bustSanityCache` also calls the live site's `/api/revalidate`, guarded by a shared secret, which clears production and its edge the same way.

- **A comment.** Approving, trashing or replying in the Studio calls `bustSanityCache({ comment: true })`, and so does a returning commenter's comment, which goes up at once. The server and the edge both clear at once, but CloudFront drops only the blog's pages (`edgePaths.comments`, the one path `/blog*`), since that is the only place comments show. A publish clears eight paths and an approval one, so AWS's free 1,000 paths a month cover hundreds of approvals. Whether "the dataset has changed" counts comments only by what the pages show of approved ones, so a comment that is waiting, or a visitor calling the action after posting one, clears nothing. After a clear, the live site emails the commenters who asked to hear about a newly approved reply (`src/lib/comments/notify-replies.ts`).

Everything that reads Sanity – the blog pages, the post list on the home page, the knowledge pack Janice reads, `llms.txt` – is cached with that same tag, so one publish refreshes all of it.

## Keeping the cache shared

Two details stop the edge from quietly keeping a copy per visitor:

- **Cookies.** The managed policy includes cookies in the cache key, so a visitor's analytics cookie would give them a copy of every page of their own. A CloudFront Function on the default behavior empties the cookies of GET and HEAD requests. No page reads a cookie on the server; one that did would need an exception there.
- **RSC payloads.** Next fetches a page's React Server Components payload from the same address with an `_rsc` query and an `rsc` header. The policy keys on the query string but not on that header, so a request with `_rsc` and no header would cache the page's HTML where its RSC payload belongs. `proxy.ts` (with `skipProxyUrlNormalize`) redirects such a request.

## Comments in a public dataset

An open post picks up new comments without a reload (`src/components/blog/live-comments`): once a minute, while the tab is visible, it fetches `/blog/<slug>/comments.json`, the post's approved comments as JSON. That route is prerendered and tagged like the post, and sits under `/blog*`, so it is cached at the edge and cleared with the post on every comment change. Readers checking between changes are answered by CloudFront and never reach the small origin or Sanity. The browser asks with `cache: "no-cache"`, so an unchanged list comes back as a short 304.

The Sanity dataset is public (the project is on Sanity's free plan), so anything in it can be queried without a token. Comments hold commenters' email addresses and text nobody has approved, so every comment's document ID starts with `comments.` (`src/lib/comments/ids.ts`): Sanity serves a document whose ID contains a dot only to a request with a token. The site reads comments with its tokens, and the post query asks only for what a reader sees. Its read client carries `SANITY_API_READ_TOKEN` for published reads too (`src/sanity/lib/live.ts`): next-sanity sends its server token only with drafts, and without it every post would show no comments.

The site writes comments with `SANITY_API_WRITE_TOKEN`, an Editor token, since the free plan has no narrower role. The Studio's sidebar sorts comments by status, its comment actions write with the editor's own session, and it offers no way to create one by hand, which would get an ID outside `comments.`.

## Hosts and redirects

CloudFront serves `macondogames.com`, `www` and `blog`, and every behavior forwards the viewer's `Host` (`AllViewer`). The container service needs it (each host is a custom domain on it, with a Lightsail certificate), and so does `proxy.ts`:

- `www.macondogames.com` → the apex, permanently.
- `blog.macondogames.com` was the old WordPress blog. Its one post's permalink redirects to the post's new address, and every other path – home, categories, tags, dates, the feed – redirects to `/blog`. The blog was hacked to serve fake shop pages, and Google indexed them, so those addresses (`/products/…`, `?goods/…`, `?b=` and a long number) answer 410 Gone, which tells it to drop them.

## Deploys

`.github/workflows/deploy.yml` runs on every push to `main`:

1. Build the Docker image (Node base image pinned by digest).
2. Push it to the Lightsail container service, which numbers it.
3. Create a deployment with the new image and its environment, including the `COMMIT` it was built from.
4. Lightsail keeps the old deployment serving until the new one passes its health check on `/api/health`, which answers without touching Sanity or any other outside service – so a Sanity outage can't fail a deploy.
5. Invalidate CloudFront, then delete all but the newest ten images.

Running the workflow by hand redeploys `main`, which is how a changed secret goes live.

## Backups

`.github/workflows/backup.yml` exports the published Sanity documents every day and keeps 90 days as workflow artifacts. The repository is public, so the export leaves out drafts and asset files, and it takes only posts, the comment settings and asset records: comments hold commenters' email addresses, so they are not backed up. Sanity's own document history is all there is for them. A restore is one command:

```bash
npx sanity dataset import <file> production --replace
```

## Cost

The Lightsail Micro service, with its load balancer and HTTPS, is about $10 a month, and CloudFront's Free plan (WAF included) costs nothing. On top of that, SES and Janice's Haiku calls are billed by use. Comments add an SES email per comment, and their invalidations share CloudFront's free 1,000 paths a month with publishes: an approval uses one path (`/blog*`), a publish eight, and past the allowance each path costs $0.005.

The Free plan comes with a monthly allowance of requests. Past it, CloudFront never bills, but it may slow the site down until the month resets. Every request counts, whether the edge answers it or not, and in December 2026 search engines' crawlers made almost half of them. So a page should ask for as few files as it can: the sparkle and shine animations are one sprite sheet each (`scripts/shine-sheets.mts`), not a picture per frame. The distribution's Manage plan panel shows how much of the month's allowance is used, and the WAF dashboard on its Security tab splits the last day's requests into verified bots, other bots and browsers.
