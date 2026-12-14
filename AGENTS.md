<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## Project overview

The Macondo Games site: Next.js 16 (App Router, `cacheComponents`), Sass modules with Tailwind 4, and Sanity for the blog.

- `src/app/(site)` is the public site: home, press, blog, contact, privacy. `src/app/(studio)` serves Sanity Studio at `/admin`.
- Blog posts come from Sanity through `src/sanity/lib/posts.ts`. Reads are cached with the `"sanity"` tag. Publishing from the Studio clears it through `bustSanityCache`, a server action anyone could call, so it clears only when the published dataset has changed since its last clear. `<SanityLive>` in the blog layout refreshes the rest. Only the blog routes read Sanity, so only they mount it.
- Security headers and the Content Security Policy are set in `headers()` in `next.config.ts`. A third-party script, frame, or connection needs its host added there. Violations are posted to `/api/csp-report` and logged. `public/.well-known/security.txt` tells people where to report a security problem; renew its `Expires` before 2027-12-01. `public/.well-known/atproto-did` holds the studio Bluesky account's DID, which lets its handle be `@macondogames.com`; `headers()` sends it as plain text, and the handle breaks if the file goes.
- The home page, the press page, and each blog post carry Schema.org JSON-LD for search engines and AI answer tools: the studio, Global Steel, and the post. `src/lib/structured-data.ts` builds it from the facts the pages show (`site.ts`, the press assets, the post), so change a fact there and both follow.
- Each blog post has comments (`src/components/blog/comments`). A visitor posts with a name and an email through `post-comment.ts`, guarded by reCAPTCHA, the bot trap, and a rate limit. A comment waits for approval unless its address has an approved comment already and it trips no rule in the Studio's Comment settings. The studio moderates in the Studio's Comments lists, whose Approve, Reply, Spam, and Trash buttons are `src/sanity/actions/comment-actions.tsx`, and is emailed about each new comment. The dataset is public, so every comment's ID starts with `comments.` (`src/lib/comments/ids.ts`), which Sanity serves only with a token: a commenter's email must never be asked for in a query whose result reaches the browser, and a comment must never be created with any other ID. The page carries approved comments only, and an open post checks `/blog/<slug>/comments.json` (prerendered and cached under `/blog*`) every minute while visible, adding new ones without a reload (`components/blog/live-comments`). A waiting comment shows only to the browser that posted it, from `localStorage`, which asks `/api/comments/status` where it stands. A comment change calls `bustSanityCache({ comment: true })`: the server clears at once, and so does the edge, for the blog's pages alone (`edgePaths.comments`, one path where a publish clears eight), and the live site then emails commenters who asked about replies (`lib/comments/notify-replies.ts`, unsubscribed through `/api/comments/unsubscribe`). Comments stay out of Janice's knowledge pack and `llms.txt`, since anyone can write them. The daily backup leaves them out, because its artifacts are public.
- `/llms.txt` and `/llms-full.txt` describe the site for AI tools, in the plain Markdown llmstxt.org proposes: the studio and the game, the pages, and every post, with `llms-full.txt` adding the factsheet and each post's full text. `src/lib/llms/llms-txt.ts` builds them from the same copy the pages use, and from the same posts Janice reads. They are prerendered and cached with the `"sanity"` tag, so a Studio publish rebuilds them and clears them from the edge with the pages.
- The Steam and Instagram feed (in the blog tube and on the home page) is `src/components/shared/feed/load-feed.ts`. It has its own one-minute cache per source, and a failed source keeps its last good list. The browser loads it once per visit from `/api/feed` and keeps it in `feed-store.ts`, so moving between pages shows it at once. An open, visible page then asks again every minute. The build has no Instagram token, so the feed is never prerendered.
- Janice Summers, the game's handler, answers visitors in a chat panel on every page (`src/components/shared/chat`). `/api/chat` streams her reply from Claude Haiku 5.5. She knows only the knowledge pack: the site's facts and copy, and the text of every post (`src/lib/chat/corpus.ts`). The pack is cached with the `"sanity"` tag, so a Studio publish rebuilds it, and the API caches it for an hour, so it must not change between requests. Her voice and rules are in `src/lib/chat/janice.ts`. Past 100K tokens of prompt Haiku costs five times as much; the route warns at 85K. The panel's art is cut from `art/chat` by `node scripts/chat-art.mts`.
- The wordmark's shine and the chrome titles' sparkles each play from one sprite sheet, so a page asks for one picture instead of one per frame. `node scripts/shine-sheets.mts` packs the frames in `art/shine` into `shine.png` and `stars.png` and writes each sheet's tile map. The timing stays in each animation's `frames.ts`, by frame name, and `shared/held-frames` shows each frame as a window on the sheet.
- `npm run dev` and `npm run build` regenerate `src/lib/static-routes.ts` before starting Next. Run them through npm, not `next` directly.
- Deploys go from `main` through `.github/workflows/deploy.yml` to the `macondogames` Lightsail container service in `ap-south-1` (Micro: 0.25 vCPU, 1 GB, about $10 a month with its load balancer and HTTPS). The image is pushed to Lightsail, which numbers it (`:macondogames.web.12`), and the deployment's `COMMIT` variable names the commit it was built from. Lightsail keeps the old deployment serving until the new one passes its health check. The workflow keeps the newest ten images, and running it by hand redeploys `main`, such as after changing a secret. The container's output (errors, CSP reports) is on the service's Logs tab. The Node base image is pinned by digest, and Dependabot updates it, the npm packages, and the actions monthly. The `overrides` in `package.json` lift five packages Sanity's CLI pulls in (`ws`, `smol-toml`, `tar`, `js-yaml`, `minimatch`) past security advisories; drop each one once `@sanity/cli` depends on a fixed version itself. Sanity 7 waits for a public replacement of `useDocumentOperation` and `ObjectInputMember`, which the Publish action and the pair inputs use. `/api/health` answers without touching Sanity or any outside service, for the container service's health check.
- `.github/workflows/backup.yml` exports the published Sanity documents every day and keeps 90 days as workflow artifacts. The repository is public, so the export leaves out drafts and asset files, and takes only the types it names (`--types`): comments, which hold email addresses, stay out. A new document type needs adding there. Restore with `npx sanity dataset import <file> production --replace`.
- The home page's Steam card (`home/features/steam-widget`) is the site's own copy of Steam's store widget, not Steam's frame, which Chrome 157+ drew with the game's capsule cut in half. Its facts come from `site.ts`, its capsule from Steam's CDN, and its release line is written in the component. Change it there when the game gets a date.
- Every page shares `src/app/(site)/opengraph-image.jpg` on Discord, X, Steam, and the rest, and a post shares its cover. `node scripts/share-image.mts` builds the picture from the press art.
- CloudFront (Free plan, distribution `E135PA0CHQMLKH`, with a zero) sits in front of the Lightsail container service for `macondogames.com`, `www`, and `blog`. Every page is prerendered whole and sends `s-maxage`, so the default behavior can cache it with the managed `UseOriginCacheControlHeaders-QueryStrings` policy (the Free plan has no custom cache policies). A request-time hole anywhere on a page, such as `io()`, `connection()`, or a client hook that suspends, makes Next send the page `private, no-store` and every visitor waits on the origin in Mumbai, so keep the shared layout free of them; `site.spec.ts` checks every page. The footer's year is cached until New Year (`footer/year-life.ts`). Only the catch-all 404 keeps a hole, in `[...missing]/not-found.tsx`, so it renders on the server with its 404 status. That policy keys on the query string and not on the `rsc` headers, so `proxy.ts` (with `skipProxyUrlNormalize`) redirects an `_rsc` address that lacks the `rsc` header, which would otherwise cache a page's HTML where its RSC payload belongs. The edge keeps a page until its `s-maxage`, so a Studio publish invalidates every page, and a deploy invalidates the pages and the public files. The addresses are in `src/sanity/lib/edge-paths.json`, and a new route or a new top-level public folder needs one there; its test fails until it has one. Neither clears `/_next`: those addresses change with their content, and a resized picture dropped from the edge is resized again by the 0.25 vCPU origin, slowly enough that a page waiting on several timed out. Steam's capsule is the exception, the one picture whose address stays when its content changes, so a deploy clears it. The Deploy workflow does its invalidation after the rollout, with its own role. A publish does it from the live site (`src/sanity/lib/clear-edge.ts`, called by `bustSanityCache` and `/api/revalidate`). A viewer-request CloudFront Function on the default behavior empties the cookies of GET and HEAD requests, because the managed policy keys on cookies and a visitor's analytics cookie would otherwise give them a copy of their own. A page that reads a cookie on the server needs an exception there. `/api/*` and `/admin*` are never cached (`CachingDisabled`). `/_next/static/*` is cached for good (`CachingOptimized`), and `/_next/image*` follows the server's cache lifetime per address and `Accept` (`Amplify-ImageOptimization`). Every behavior forwards the viewer's `Host` (`AllViewer`), which the container service (each host is a custom domain on it, with a Lightsail certificate) and the redirects in `proxy.ts` need. A new host or path for the site needs that policy too. The WAF blocks: its core protections are on, and rate limiting blocks an address past 2,000 requests in 5 minutes. The Free plan offers no custom rules.

Environment variables, kept in `.env.local` locally:

- `SANITY_API_READ_TOKEN` (required). The site fails to start without it, because the root layout imports the Sanity client.
- `SANITY_API_WRITE_TOKEN` is an Editor token that lets the site store comments, mark replies as announced, and unsubscribe commenters (`src/lib/comments/store.ts`). Deploys take it from the `SANITY_API_WRITE_TOKEN` repository secret. Locally, without it, a comment is accepted but not stored. In production, a missing token makes every comment fail.
- `REVALIDATE_SECRET` guards `/api/revalidate`. Locally it also lets a Studio publish clear the live site's cache.
- `INSTAGRAM_ACCESS_TOKEN` (optional). Without it the feed shows Steam only.
- `NEXT_PUBLIC_RECAPTCHA_SITE_KEY` and `RECAPTCHA_SECRET_KEY` (reCAPTCHA v3, score based) guard the contact form. The site key is read at build time; deploys take it from the `RECAPTCHA_SITE_KEY` repository variable. Locally, without either key, the form skips the check. In production, a missing secret makes the form refuse every message.
- `NEXT_PUBLIC_GA_ID` is the Google Analytics 4 measurement ID. It is read at build time; deploys take it from the `GA_ID` repository variable. Without it there is no cookie banner and no analytics. The tag loads only after a visitor accepts cookies.
- `CONTACT_TO` is the comma-separated list of addresses the contact form emails. Deploys take it from the `CONTACT_TO` repository secret. The form sends through Amazon SES in `ap-south-1` from `contact@macondogames.com`, with the key of an IAM user that may only send from that address. Lightsail containers cannot take an IAM role, so deploys pass that key from the `SES_ACCESS_KEY_ID` and `SES_SECRET_ACCESS_KEY` repository secrets into the container as `AWS_ACCESS_KEY_ID` and `AWS_SECRET_ACCESS_KEY`. Rotate it in IAM, update the secrets, and run the Deploy workflow. Locally, without `CONTACT_TO`, a message is accepted but not emailed; with it, sending needs AWS credentials on the machine.
- `KIT_API_KEY` and `KIT_FORM_ID` sign people up for studio news in Kit, from the home page banner and the contact form's checkbox (`src/lib/newsletter.ts`). The Kit form is double opt-in, so Kit sends the confirmation email, keeps the list, and handles unsubscribes. Issues are written and sent in Kit. Deploys take the key from the `KIT_API_KEY` repository secret and the form ID from the `KIT_FORM_ID` repository variable. Locally, without them, a sign-up is accepted but only logged. In production, a missing one makes every sign-up fail.
- `CLOUDFRONT_DISTRIBUTION_ID`, `CLOUDFRONT_ACCESS_KEY_ID`, and `CLOUDFRONT_SECRET_ACCESS_KEY` let a Studio publish clear the pages CloudFront holds. The key belongs to an IAM user that may only create invalidations on the distribution. It has names of its own because the container's `AWS_*` key is the SES one. Deploys set the distribution ID in `deploy.yml` and take the key from the `CLOUDFRONT_ACCESS_KEY_ID` and `CLOUDFRONT_SECRET_ACCESS_KEY` repository secrets. Locally, without them, a publish leaves the edge alone, and the live site clears it when the publish reaches `/api/revalidate`. In production, a missing one is logged on every publish, and the edge keeps the old pages.
- `ANTHROPIC_API_KEY` lets Janice answer. Deploys take it from the `ANTHROPIC_API_KEY` repository secret. Locally, without it (or an `ANTHROPIC_AUTH_TOKEN`), she replies that comms are offline and gives the knowledge pack's size, without calling the model. In production, a missing key makes every message fail with a note to use the contact form. The chat shares the reCAPTCHA keys with the forms, and limits each address to 20 messages in 10 minutes per server node. The address comes from `src/lib/guard/client-ip.ts`, which skips whatever the visitor wrote into `X-Forwarded-For`.

Local dev reads and writes the same `production` dataset as the live site.

## Docs

`README.md`, `docs/architecture.md`, and `docs/janice.md` describe the site to people reading the repository on GitHub. Keep them true in the same change as the code, without being asked. When a change adds a feature, add it where the docs describe its kind. When it removes one, remove its part. When it changes one, or moves, renames, or deletes a file or folder the docs name, rewrite what they say. Numbers the docs quote, such as test counts, sizes, costs, and request counts, are updated when they change. This file follows the same rule for the conventions it records.

## Component layout

Place a component by who imports it now. When that set of callers changes, move the component and its module in the same change. This applies to existing components as well as new ones.

`src/components/shared` is for a component the layout renders, or one that more than one page imports. `src/components/<page>` is for a component that only that page imports. Nest a component inside the one section that uses it.

```
src/components/shared/navbar/navbar.tsx
src/components/home/hero/hero.tsx
src/components/home/features/steam-widget/steam-widget.tsx
```

Move it when the callers change:

- A second page starts importing a page section: move it to `shared`.
- A shared component is left with one page: move it into that page's folder.
- A component is left with one section: nest it inside that section.
- A nested component is imported by another section of the same page: lift it to that page's folder.

A CSS module stays beside its component and moves with it.

### Files and folders

File and folder names are kebab-case. A folder is named for its main file (`footer/footer.tsx`), and a component that has its own module or tests gets a folder. A small piece with neither, used only by its parent, sits beside the parent as a plain file (`footer/copyright-year.tsx`). Do not add an `index.ts` that only re-exports; import the file itself. Sanity's `src/sanity/schema/index.ts` is the exception, because Sanity expects it.

A component's folder also holds the logic only it uses: helpers, their tests, and its server action. A form's server action is named for what it does (`send-message.ts`, `join-newsletter.ts`) and starts with `"use server"`. A `"use server"` file can only export async functions, so rules that need testing go in a plain sibling file (`fields.ts`, `deliver.ts`).

## Modules outside components

Code that is not a component follows the same rule: place it by who imports it now.

- A helper used by one component sits beside that component.
- A feature's helpers, once there are two or more files, go in `src/lib/<feature>/`: `lib/chat` (Janice's knowledge pack and request), `lib/comments` (comment IDs and rules, the write client, their emails, and reply notices), `lib/guard` (reCAPTCHA, the visitor's address, the rate limit, body limits), `lib/first-paint` (the scripts the layout inlines to run before the first paint), and `lib/form` (sending a form with its reCAPTCHA token, and bringing it back blank on a return).
- Only code the whole site uses goes in the `src/lib` root (`site.ts`, `structured-data.ts`, `consent.ts`).
- When three files in the `lib` root serve one concern, group them in a folder.

A browser check that two or more files make is one helper. The reduced-motion setting is `src/lib/reduced-motion.ts` (`prefersReducedMotion()` and `useReducedMotion()`). The first-paint scripts are strings, so they keep their own copy.

A module that reads a secret or calls a paid or outside service starts with `import "server-only"`. A client component that imports it then fails the build instead of shipping the secret. Examples are `lib/newsletter.ts`, `lib/guard/verify-recaptcha.ts`, `contact-form/deliver.ts`, `feed/load-feed.ts`, and `sanity/lib/live.ts`. A `"use server"` file does not take it, because client code imports server actions. Vitest maps `server-only` to its empty entry, so the unit tests can load these modules.

Import across folders with `@/` (for `src/`) or `@root/` (for the repo root, such as `public/` and `sanity.config.ts`), and within a folder with `./`. Do not import through `../`. The scripts Node runs directly are the exception, because Node does not read the `tsconfig` aliases.

## Page composition

A route's `page.tsx` imports that page's sections and places them. The page owns the shell that arranges those sections, including its module.

```tsx
export default function PressPage() {
  return (
    <main className="flex flex-1 flex-col">
      <article className={styles.page}>
        <div className={styles.inner}>
          <PressTitle />
          <div className={styles.layout}>
            <Factsheet />
            <Kit />
          </div>
        </div>
      </article>
    </main>
  );
}
```

Name a section for what it is (`hero`, `factsheet`, `kit`) and keep its module beside it. The home page is the same shape: `page.tsx` imports `Hero` and `Features`.

The page is the only place that assembles the whole route.

When two routes share one shell, the module is named for the shell and sits in the parent route's folder. The blog index and each post use `blog/blog-shell.module.scss`.

## Sass styles

`src/app/globals.scss` is the stylesheet entry. It keeps the Tailwind import and pulls in shared partials with `@use`. Do not add component rules there.

Shared styles live in partials under `src/app/styles/`. A partial filename starts with `_`, for example `src/app/styles/_tokens.scss`. From `globals.scss`, import it as `@use "styles/tokens"`. `sassOptions.loadPaths` includes that directory, so any stylesheet can `@use "tokens"` or `@use "motion"`.

A partial that a module `@use`s emits no CSS: only variables, mixins, and functions. Sass copies a partial's rules into every module that uses it, and a module's keyframe names are local, so a module that animates with a shared mixin also includes the keyframes mixin (`_vcr.scss` has `vcr-lock-keyframes`). A partial that emits CSS is loaded only by `globals.scss`, and only styles what sits outside any component: the theme, font fallbacks, the reCAPTCHA badge, and frames.

Styles for one component live in a CSS module beside that component, for example `src/components/shared/navbar/navbar.module.scss`, imported from `navbar.tsx`. Layout that is already a Tailwind utility stays a utility class on the component.

`next.config.ts` compiles `globals.scss` through Sass and Tailwind. It compiles `*.module.scss` with `sass-loader` and `as: "*.module.css"`. The `*.css` rule must exclude `*.module.css`. That pattern also matches module files, and treating one as plain CSS drops the class-name exports.

## Images

A content picture uses `next/image`. In the same change, allow its host in `images.remotePatterns` in `next.config.ts`. Set `protocol`, `hostname`, and a `pathname` that covers the files. A signed URL needs its query string, so leave `search` unset. Pass `sizes` for the width the layout actually paints. Use `fill` when a frame sets the box.

```tsx
<Image src={src} alt="" fill sizes="14rem" className={styles.image} />
```

```ts
{
  protocol: "https",
  hostname: "**.cdninstagram.com",
  pathname: "/v/**",
}
```

A host that cannot be allowlisted stays a plain `img`, with the eslint exception that says why, so the picture still renders. Do not point `next/image` at a host that is missing from `remotePatterns`. That request fails.

A `quality` other than 75 must be listed in `images.qualities`. Logos use 90, which is already listed.

## Image loading

Every picture holds its box before it loads. A static import or `width` and `height` set the box. A `fill` picture needs a frame that sets it. An empty frame paints `tube-glass` from `_tube.scss`, not black.

A picture built from several pieces shows whole or not at all, and so does everything inside it. Examples are the blog monitor (housing, bezel, cover, and the post's text), the home hero's monitor and its screenshot, the Steam card's rails, and the holder sheets. Nothing in a container shows before the container. Put `data-frame` and `suppressHydrationWarning` on the outermost wrapper, and `data-part` on each piece. `src/lib/first-paint/frame-reveal.ts` hides the whole frame, contents included, until every piece has loaded. A background image cannot be a piece, so a container painted from a picture uses an `Image` with `data-part`. A piece with a blurred preview also takes `data-preview`, so the frame does not wait for the full file.

```tsx
<span className={styles.monitor} data-frame="" suppressHydrationWarning>
  <span className={styles.screen} data-part="">
    <BlogImage image={image} preload={preload} frame />
  </span>
  <Image src={monitor} alt="" preload={preload} data-part="" className={styles.bezel} />
</span>
```

A content picture gets a preview. For a Sanity image, pass `metadata.lqip` as `blurDataURL`. For a static import, use `placeholder="blur"`.

Load in view order. A picture in the first view takes `preload`. Do not use `priority`, and do not combine `preload` with `loading` or `fetchPriority`. Every piece of a first-view frame preloads with it, so no piece waits on another. A first-view picture inside a frame that has a blurred preview (`data-preview`) is the exception: the frame does not wait for it, so it loads eagerly with `fetchPriority="low"` instead of preloading, and the pieces the frame waits for go first. `BlogImage` does this for a monitor cover. Everything else stays lazy. A picture that shows only under the pointer, or is decoration, takes `fetchPriority="low"`. Examples are the button faces and the sparkle frames.

A looping clip in a post is a Video block (an MP4 and a poster still), not a GIF. It downloads nothing until it nears the viewport, and under reduced motion it shows the poster and never plays. `scripts/gifs-to-video.ts` converts a post's GIFs into Video blocks.

Keep `unoptimized` for files the optimizer would break, such as an animated GIF or WebP. A large still picture goes through the optimizer. The hero bezel went from 765 KB to 176 KB that way.

## Unused styles

When you add, change, or remove styles, fonts, or theme tokens, also remove the unused ones in the same change. Do this without being asked. Leave styles alone on a task that does not touch them.

Search components, layout, and stylesheets for real references. Remove what nothing uses: `next/font` loads and the CSS variables they set, color and font tokens, Sass variables, `@theme` entries, rules, keyframes, mixins, functions, partials, CSS-module classes, and a stylesheet nothing imports.

A token that is still read stays, including a custom property used only from a module or a raw property. A word in site copy is not a use. Leave Tailwind's own default theme in place.

## Reveals

A fade plays only on a genuine first arrival. Anything already on screen appears instantly, with no fade. That includes anything already scrolled past, anything there on a reload partway down, and anything there when the visitor comes back to a page. Render it visible from the server, and let the client hide only what has yet to arrive. A server render that starts hidden flashes on reload.

The home hero's opening is the one exception. While the hero is in view on arrival, everything after it waits and fades in with the hero's copy (`hero.module.scss`), and the grid and Janice's portrait monitor fade in with the opening. Once the visitor has moved to another page, both are there at once (`chat.module.scss`). `src/lib/first-paint/arrival.ts` marks a visit that lands below the hero with `data-midway` on `<html>` before the first paint, and that visit paints everything at once. The opening itself must not wait for hydration, or the JavaScript bundle sits in front of the home page's largest paint. `src/lib/first-paint/hero-opening.ts` starts the scene fade from the server's markup once the first frame has loaded, and `hero.tsx` carries on from the phase it finds.

The hero's screen and Janice's monitor power on like an old CRT (`src/app/styles/_power-on.scss`): a line, then snow, then the picture through the static. Janice's powers on only on the page a visit lands on. The hero's powers on with the wordmark and the copy, and again each time the visitor moves to the home page, since showing the kept-mounted page restarts its animations. On a visit that lands below the hero, both are simply on. Every page change also rolls a channel change over the page and her monitor (`shared/channel-change`).

Every fade, slide, and glow has a `prefers-reduced-motion: reduce` path. With reduced motion, the element shows in its finished state, not its first frame. The grid, for example, holds at the peak of its glow. Declare a reveal's transition under `prefers-reduced-motion: no-preference` rather than cancelling it under `reduce`: a state selector such as `.hero[data-intro="copy"] .copy` outweighs a later `transition: none`, and the fade plays anyway. `reveals.spec.ts` records every fade that starts on arrival under reduced motion.

## Shared motion values

A length, time, or rate used in more than one file is a Sass variable in `src/app/styles/_motion.scss`. A value used by one component stays in that component's module.

`_theme.scss` publishes a shared value as a custom property when a stylesheet or a client component needs it at runtime. JavaScript reads that property. It does not redeclare the number.

Keyframe offsets stay Sass values. A custom property cannot be a keyframe stop.

```scss
@use "motion";

padding-top: motion.$edge-gap;
```

`src/app/styles` is on the Sass load path, so modules and partials both `@use "motion"`. One-off measurements, such as a logo's pixel gap, stay in the component that measures them.

## Shared names

A Sass variable, a custom property, or a JavaScript constant used in more than one file is named for the value. The name has to make sense in every file that reads it.

```scss
// Press, the blog, and the feature band share this row.
$row-width: 72rem;
```

When a second file starts reading a value, rename it in that change if the old name only fits the first file. `$holder-width` is the side tube on the press page and the blog. `$monitor-bezel-w` is the monitor frame the blog cover, the press screenshots, and the Steam card all slice.

A value that one file uses keeps that file's name. `$shots-pair` is where the press screenshots sit side by side.

## Chrome titles

Every page title is `ChromeLetters`, including the 404 and the error page (`shared/status-title`). Its two sparkle stars always sit on the letters' ink: the big star on the top-right corner of the last glyph, and the small star on the bottom-left corner of the first glyph. Never leave one floating beside a word or on its box.

Look at the corner's shape first. If the corner is a point, the star's center sits on that point. If the corner is cut by a line (a bevel or chamfer, like the E and the R in ERROR), the star's center sits on the midpoint of that line. The 404's corners are points; ERROR's are lines.

The corners differ by glyph, so each word sets its own `--star-left`, `--star-bottom`, `--star-right`, and `--star-top` on `[data-letters]`, in `em`. Measure them on the Commando ink inside the line box, correct for the stars' `$chrome-star-scale`, and check the result in the browser. A new title word, or a changed one, needs new offsets in the same change. The defaults in `chrome-letters.module.scss` fit THE BAD only.

## Accessibility

The site should pass WAVE and axe with no errors. Check a change in the browser with the keyboard, not only by reading the markup.

Every page has exactly one `h1`. On the home page it is the Global Steel wordmark in the hero. Headings go down one level at a time.

Text painted with a gradient keeps a real `color` and hides it with `-webkit-text-fill-color: transparent`. Contrast checkers read `color`, and `color: transparent` counts as invisible text. `chrome-letters.module.scss` is the pattern.

Text has to survive wider letter, word, and line spacing set by the reader. Do not add `white-space: nowrap` to text that can grow. The chrome titles are the exception that handles it: `ChromeLetters` keeps a title on one line and sets `data-wrap` only when the words are wider than the heading. Do not make a chrome title wrap through CSS alone. Firefox can wrap text that exactly fills its shrink-to-fit box, so THE GOOD broke onto two lines there even though it fit. Check title changes in Firefox as well as Chrome.

Every control's focus indicator changes what it covers by 3:1 or more, and stays inside any box that clips it (the feed's ring is drawn inside each post). Janice's launcher never hides the control that has focus: `scroll-padding-bottom` on `html` in `_theme.scss` keeps a control scrolled into view above her. `focus.spec.ts` checks both on every page.

An overlay such as the mobile menu makes the page behind it `inert`, and holds it still with `lockPage` (`lib/overlay.ts`), which also stops iOS Safari from scrolling it under the overlay. Do not pin the body with `position: fixed` to do that: the header and the grid are sticky, and would go with it. Escape closes it and returns focus to the control that opened it. The skip link sits above the header (`z-[80]` over the header's `z-[70]`) so it shows when it has focus.

A URL that matches no route goes through `src/app/(site)/[...missing]/page.tsx` to `not-found.tsx`, so the 404 keeps the site layout, `lang`, and a `main`. The site and the Studio have separate root layouts, so without the catch-all Next serves a bare 404. A page that throws gets `src/app/(site)/error.tsx`, in the same layout, and an error in a root layout gets `src/app/global-error.tsx`. The 404 and the error page share `status-page.module.scss`.

Alt text describes what the picture shows, in one short sentence. It never repeats the caption, which a screen reader already reads. This holds for alt text written in the Sanity Studio as well. A decorative picture takes `alt=""`.

Looping motion stops under `prefers-reduced-motion` (see Reveals). By choice there is no on-page pause toggle, so do not add one.

## Scripts

Scripts in `scripts/` are TypeScript and start with a comment that says what they do and how to run them. Node runs `.mts` files directly (`node scripts/chat-art.mts`). A script that `sanity exec` runs is `.ts` (`gifs-to-video.ts`). Code that a script and the site share sits in `src/lib` as `.mts`, so Node reads it as a module (`collect-site-routes.mts`).

## Linting

`npm run lint` must pass with no errors and no warnings. A change is not done while lint fails. Run it on the files you touched before finishing, and fix what it reports.

Fix the code. Do not silence a rule with a disable comment unless the rule cannot see a real constraint, and then say why in the comment.

```tsx
// Escaping the apostrophe satisfies react/no-unescaped-entities.
SHOOT &apos;EM UP.
```

In Claude Code, a hook in `.claude/settings.json` runs eslint on each file Claude edits and reports what fails.

## Testing

`npm test` runs the unit tests (Vitest). `npm run test:e2e` runs the end-to-end tests (Playwright). `npm run typecheck` generates the route types and runs `tsc`. The Test workflow runs all of them, with lint and `npm audit` (critical advisories fail it), on every pull request. After the end-to-end tests it checks the Lighthouse budget in `lighthouserc.cjs` against the same build: the JavaScript a page loads must stay under 300 KB compressed. Raise the budget only on purpose.

Test features, not lines. A test exists because a visitor, an editor, or a crawler would notice the thing it guards breaking. Do not write a test to raise coverage, and do not snapshot markup or test static copy.

A unit test sits beside the file it tests as `*.test.ts` and runs in Node. It covers logic with rules: the contact form's validation, reCAPTCHA check, and SES email; the newsletter sign-up and its Kit calls; the chat's knowledge pack, request rules, rate limit, and reply links, and the keyboard height its panel expects; the comment form's rules, moderation, and server action, the reply emails, and the comment routes; the feed's parsing and merge (`parse-feed.ts`); the domain redirects in `proxy.ts`; the API routes; the press zips; how posts get their images; and the cache clearing a Studio publish triggers (`bust-cache.ts`). Fake the edges (`fetch`, `next/headers`, SES, Sanity, the Anthropic SDK) with `vi.mock` and `vi.stubEnv`. Keep code that needs testing out of `"use cache"` functions, as `parse-feed.ts` is kept out of `load-feed.ts`.

An end-to-end test lives in `e2e/` and covers what only a browser shows: forms, consent, the menu, reveals, frames, the chrome titles, and the checks in `site.spec.ts` that run on every page (axe at desktop and phone widths and in full motion, the CSP, metadata, and internal links). Axe also scans the open chat, each form's errors and what follows a send (the comment form's included), and the error page. `focus.spec.ts` measures every control's focus indicator from screenshots. Playwright builds the site and serves it on port 3100, in Chromium and Firefox. `E2E_SKIP_BUILD=1 npm run test:e2e` reuses the last build. Locally a server already on 3100 is reused.

- Import `test` and `expect` from `e2e/fixtures.ts`. It answers Google Analytics requests itself, so no test reaches Google, and it starts each test with a saved cookie answer. Set `test.use({ consent: "unset" })` to see the banner.
- The build sets a placeholder `NEXT_PUBLIC_GA_ID`, so the banner and the footer's Cookie settings exist under test.
- The fixtures also answer `/api/chat` as Janice, so no test reaches the model.
- Never let a contact form, newsletter sign-up, or comment reach the server in an end-to-end test. Their server side is covered by the unit tests. `contact.spec.ts`, `newsletter.spec.ts`, and `comments.spec.ts` fail if the form posts at all, and `comments.spec.ts` answers `/api/comments/status` itself. To see what follows a send, answer the action in the browser with `actionReturns` or `actionThrows` from the fixtures.
- Tests read the live dataset. Find posts through the sitemap (`blogPostPaths`), never by title or slug.
- A new page is covered by `site.spec.ts` once it is in `src/lib/static-routes.ts`.

When you change a feature, update its tests in the same change. When a bug is fixed, add the test that would have caught it.

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
