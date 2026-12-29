<div align="center">

# Macondo Games

**The website of Macondo Games and its first game, Global Steel – built to feel like switching on the TV on a Saturday morning in 1986.**

[**macondogames.com**](https://macondogames.com) · [Press kit](https://macondogames.com/press) · [Blog](https://macondogames.com/blog) · [Global Steel on Steam](https://store.steampowered.com/app/1073970/)

[![Test](https://github.com/mrinalmech/macondogames.com/actions/workflows/test.yml/badge.svg)](https://github.com/mrinalmech/macondogames.com/actions/workflows/test.yml)
[![Deploy](https://github.com/mrinalmech/macondogames.com/actions/workflows/deploy.yml/badge.svg)](https://github.com/mrinalmech/macondogames.com/actions/workflows/deploy.yml)
![Next.js 16](https://img.shields.io/badge/Next.js-16-black?logo=nextdotjs)
![React 19](https://img.shields.io/badge/React-19-149eca?logo=react)
![TypeScript](https://img.shields.io/badge/TypeScript-6-3178c6?logo=typescript&logoColor=white)
![Sanity](https://img.shields.io/badge/CMS-Sanity-f03e2f?logo=sanity&logoColor=white)
![AWS](https://img.shields.io/badge/AWS-Lightsail%20%2B%20CloudFront-ff9900?logo=amazonwebservices&logoColor=white)

<img src="docs/media/power-on.gif" alt="The home page loading: the console monitor powers on like an old CRT, with a line, then snow, then Global Steel gameplay, while the wordmark and Janice's portrait come up." width="800">

</div>

## About

Macondo Games is an independent game studio in India, and Global Steel is our first game – a 2D run-and-gun platformer inspired by 1980s Saturday-morning cartoons and arcade shooters. This repository is the studio's website.

I rebuilt the site for two reasons – to update its look to match the visual style of Global Steel, and to bring all of its parts under one roof. Earlier the main site, the blog and the press kit were all separate (the blog was a WordPress install on its own subdomain). Now they live in one Next.js app, with the blog written in a Sanity Studio built into the site itself.

The brief for the look was simple: the site should feel like an '80s cartoon. The brief for everything under the paint was just as simple – it should be fast from anywhere in the world, work for everyone, and cost about as much as a lunch a month to run.

In this README I go through what the site does and how each part is built. [AGENTS.md](AGENTS.md) is the full engineering guide – the rules the code follows for components, styles, images, accessibility and tests – and [docs/](docs) has deeper write-ups on the [architecture](docs/architecture.md) and on [Janice, the AI chat](docs/janice.md).

## Contents

- [Gallery](#gallery)
- [Features](#features)
- [Architecture](#architecture)
- [Performance](#performance)
- [Accessibility](#accessibility)
- [Security](#security)
- [Testing and CI/CD](#testing-and-cicd)
- [Tech stack](#tech-stack)
- [Project structure](#project-structure)
- [Running it locally](#running-it-locally)
- [Credits and license](#credits-and-license)

## Gallery

| Home | Blog |
| :---: | :---: |
| <img src="docs/media/home.jpg" alt="The home page: the Global Steel wordmark over a command console whose monitor plays gameplay, with Janice's portrait monitor in the corner." width="420"> | <img src="docs/media/blog.jpg" alt="The blog: the latest post's cover on a grey monitor, with a tube of Steam and Instagram updates beside it." width="420"> |
| **Press kit** | **Janice on comms** |
| <img src="docs/media/press.jpg" alt="The press kit: a factsheet panel beside the game's description and feature list, under chrome PRESS KIT lettering." width="420"> | <img src="docs/media/janice.jpg" alt="The chat panel open beside Janice's portrait, with her greeting and four starter questions." width="420"> |
| **Contact** | **404** |
| <img src="docs/media/contact.jpg" alt="The contact page with its form and the studio's channels." width="420"> | <img src="docs/media/not-found.jpg" alt="The 404 page in chrome lettering over the neon grid." width="420"> |

<table>
<tr>
<td align="center"><b>On a phone</b><br><img src="docs/media/mobile-home.jpg" alt="The home page on a phone, with the wordmark over the console monitor and the Steam card below." width="240"></td>
<td align="center"><b>Changing channels</b><br><img src="docs/media/channel-change.gif" alt="Moving from the home page to the press kit and the blog, with a band of static rolling up the screen on each move." width="520"></td>
<td align="center"><b>The blog on a phone</b><br><img src="docs/media/mobile-blog.jpg" alt="The blog on a phone, with the post's cover on a monitor." width="240"></td>
</tr>
</table>

## Features

### The control room

The home page drops you into a command centre – the kind of room every '80s team of heroes reported back to after a mission. The monitor in the middle plays actual Global Steel gameplay, and the console around it is drawn in the same hand-inked style as the game.

The first time you land, that monitor powers on like an old CRT set. A thin bright line flickers across the middle, splits and rolls apart, snow fills the glass and the picture fades in through the static (`src/app/styles/_power-on.scss`).

**How it's built.** The opening must not wait for React to hydrate, or the JavaScript bundle would sit in front of the home page's largest paint. So a small script inlined in `<head>` (`src/lib/first-paint/hero-opening.ts`) starts the fade from the server's markup as soon as the first frame has loaded, and `hero.tsx` picks up from whatever phase it finds. Another first-paint script (`arrival.ts`) notices when a visit lands below the hero – a reload halfway down, say – and marks `<html>` so that everything simply paints at once instead of fading in under the visitor.

### Changing channels

Every time you move to another page, the site "changes the channel". A VHS tracking band rolls up the screen through a burst of static and the new page is waiting underneath. The header stays put, like the frame of the TV, while everything behind it changes. Hover over a menu link and it splits into red and cyan ghosts, like a signal that hasn't quite locked on.

**How it's built.** The effect (`src/components/shared/channel-change`) plays over the page rather than in front of it – the new route is already rendered when you click, so it never slows navigation down.

### Chrome and neon

Every page title is set in chrome lettering with a pair of sparkle stars, straight off a toy box. The stars sit on the letters' actual ink – the big one on the top corner of the last glyph, the small one on the bottom corner of the first – so each word carries its own measured offsets in `em`. A pointed corner gets the star on the point; a bevelled corner (like the E and R in ERROR) gets it on the midpoint of the bevel. Behind all of it, a neon grid runs off to the horizon.

**How it's built.** The stars, and the glint that sweeps across the Global Steel wordmark, are hand-drawn frame animations on one 2-second, 24 fps clock. Each one plays from a single sprite sheet: `scripts/shine-sheets.mts` trims every frame in `art/shine` to its ink and packs it into the sheet with a clear gutter, so a resized sheet never bleeds one frame into the next. `shared/held-frames` shows each frame as a window on the sheet, timed by CSS from the frame list in `frames.ts`.

**How it's built.** `ChromeLetters` (`src/components/shared/chrome-letters`) paints the gradient but keeps a real `color` under `-webkit-text-fill-color: transparent`, so contrast checkers still read the text. It keeps a title on one line and only wraps when the words are genuinely wider than the heading – Firefox can wrap text that exactly fills its box, so CSS alone wasn't enough.

### Frames that arrive whole

The monitors, the side tube and the Steam card are each built from several images – a housing, a bezel, a screen, the content. On a slow connection they would arrive one by one and the frame would assemble itself on screen. Instead, a frame shows up whole or not at all.

**How it's built.** `src/lib/first-paint/frame-reveal.ts` is inlined in `<head>` and holds back every element marked `data-frame` until each `data-part` image inside it has loaded, then fades the frame in. A frame that is ready within 150 ms (a cached reload) just appears. A part with a blurred preview is marked `data-preview` so the frame doesn't wait for the full file. Without JavaScript nothing is hidden.

### Janice Summers, on comms

In the corner of every page sits Janice Summers, Global Steel's handler. Hit **Talk** and she answers questions about the game, the studio and the blog. Her portrait monitor powers on with the home page and changes channel with the rest of the site, and her reply types out at reading speed with her mouth moving along.

Janice is an AI character, but she only knows what the site itself says. Ask her about something the site doesn't cover and she tells you so and points you to the contact page, rather than making something up.

**How it's built.** `/api/chat` streams her reply from Claude Haiku 5.5. Her whole knowledge is a "knowledge pack" (`src/lib/chat/corpus.ts`) built from the same copy the pages use, plus the full text of every blog post. The pack is cached with the `"sanity"` tag, so publishing a post rebuilds it, and it sits behind her fixed instructions so the API can prompt-cache both. The route is guarded by reCAPTCHA v3, a body-size limit and a per-address rate limit of 20 messages in 10 minutes, and it warns when the prompt nears the 100K-token line where Haiku's price goes up. [docs/janice.md](docs/janice.md) goes through it in detail.

### The blog and its Studio

Posts play on a monitor – the cover on the screen and the story on the glass below. Beside them is a tube with the latest updates from Steam and Instagram.

The blog runs on Sanity, and the Studio is mounted inside the site at `/admin`. I shaped it around how we actually write: text, images, and pairs of images or clips side by side for comparisons (like the walk cycles in our first post). Clips are short muted MP4s instead of heavy GIFs – each needs a poster still and a one-line description for screen readers, so none goes out without them. They don't download until you scroll near them, and under reduced motion you get the still.

**How it's built.**

- A custom **Publish** action (`src/sanity/actions/publish-with-posted-by.tsx`) adds the author's name and then clears the site's cache.
- Reads go through `src/sanity/lib/posts.ts` and are cached with the `"sanity"` tag. Publishing calls `bustSanityCache`, which revalidates the tag and invalidates CloudFront. Since anyone could call that server action, it only clears when the published dataset has actually changed since its last clear.
- `scripts/gifs-to-video.ts` converted the old WordPress post's GIFs into Video blocks, and `proxy.ts` 301-redirects the old `blog.macondogames.com` addresses to their new home. The fake shop pages a hack left in Google's index get a 410 Gone instead.
- A GitHub Action exports the published documents every day and keeps 90 days of backups. Comments are left out, since they hold commenters' email addresses.

### Comments, moderated

Under every post is a comment thread that works like a classic blog's: name and email, replies one level deep, and every comment read by the studio before it shows. There are no accounts and no third-party script. Once a post has comments, its count follows the date on the blog index and under the post's title, where it links to the thread.

- **Moderation lives in the Studio.** Comments arrive in a *Waiting for approval* list, with buttons to **Approve**, **Reply** (posted as the studio, with a badge), **Spam** and **Trash**. The studio gets an email for each new comment with a link straight to it. *Comment settings* hold the rules: a link limit, words that hold a comment for review, whether a returning commenter's comment goes up at once, and how many days after publishing a post closes. Each post can also turn comments off or close on a date.
- **The writer sees their comment while it waits.** Pages are cached for everyone, so a waiting comment exists only in the browser that posted it (`localStorage`, not a cookie). The browser asks `/api/comments/status` where it stands, and lets it go once it's on the page or the studio has trashed it.
- **Replies by email, if asked.** A commenter can tick a box to hear about replies. Mail goes through SES with a one-click `List-Unsubscribe` header, and the unsubscribe link asks before it acts, because mail scanners open every link.
- **Private in a public dataset.** The Sanity dataset is public, but every comment's ID starts with `comments.`, and Sanity serves those only to requests with a token. So emails, and comments nobody approved, can't be read through Sanity's API, and the page query never asks for the email.
- **Live on an open page.** While a post is open and visible, it checks the post's `comments.json` once a minute and slots in any new comment without a reload, updating both counts and telling screen readers how many arrived. That file is prerendered and cached with the post, so CloudFront answers the checking: the server and Sanity only work once after each comment change, however many people are reading.
- **Quick, and cheap on CloudFront.** Approving a comment clears the origin and the edge at once, so it shows for everyone within a minute or so. Comments only appear on the blog, so the edge drops just `/blog*`: one invalidation path, where a publish uses eight. Approved comments are prerendered with the post, so search engines see them, and they appear in the post's Schema.org data. Janice and `llms.txt` never read them.

### The feed

The Steam news and Instagram posts in the blog tube and on the home page come from `src/components/shared/feed/load-feed.ts`. Each source has its own one-minute cache, and a source that fails keeps its last good list, so an Instagram outage never empties the tube. The browser loads the feed once per visit from `/api/feed` and keeps it in a small store, so moving between pages shows it at once, and an open, visible tab asks again every minute.

### The press kit

Everything press and creators need is on one page – a factsheet, the game's description and features, the studio's story, and the screenshots and logos. Each set downloads as a single zip. The zips are written by a small zip writer of our own (`press/download/zip.ts`, using Node's `crc32`) with a fixed timestamp, so the same files always make the same zip.

### Found by search engines and AI tools

- The home page, the press kit and every post carry **Schema.org JSON-LD** (the studio, the game, the article), built in `src/lib/structured-data.ts` from the same facts the pages show, so a fact only lives in one place.
- [`/llms.txt`](https://macondogames.com/llms.txt) and [`/llms-full.txt`](https://macondogames.com/llms-full.txt) describe the site for AI tools in the plain Markdown [llmstxt.org](https://llmstxt.org) proposes. They're prerendered and rebuilt on every publish.
- Every page shares a social card built from the press art (`scripts/share-image.mts`), and a post shares its own cover.

### Forms and the newsletter

The contact form sends through **Amazon SES**, and the "Mission Briefings" sign-up (on the home page and as a checkbox on the contact form) goes to **Kit**, which handles double opt-in, the list and unsubscribes. They and the blog's comment form are protected by score-based reCAPTCHA v3 and a hidden bot trap. Each server action is a thin `"use server"` file over plain, unit-tested modules (`fields.ts`, `deliver.ts`), and the forms come back blank when you return to the page.

### Cookies only if you say yes

There is no tracking until a visitor accepts cookies. Google Analytics 4 loads only after consent, the answer lives in one first-party cookie, and the footer's **Cookie settings** link reopens the choice at any time.

## Architecture

```mermaid
flowchart LR
  V([Visitor]) --> CF

  subgraph AWS
    CF["CloudFront<br/>WAF · edge cache<br/>cookie-stripping function"]
    LS["Lightsail container<br/>Next.js 16 (Node 22)<br/>ap-south-1"]
    SES[Amazon SES]
    CF -->|"pages, /_next/*, /api/*"| LS
    LS --> SES
  end

  LS -->|"posts, comments, Studio"| SAN[(Sanity)]
  LS -->|"Janice"| ANT[Claude Haiku 5.5]
  LS -->|"newsletter"| KIT[Kit]
  LS -->|"feed"| FEED[Steam · Instagram]
  LS -->|"form checks"| RC[reCAPTCHA]
  SAN -. "publish → revalidate + invalidate" .-> LS
  LS -. "invalidate /*" .-> CF

  GH[GitHub Actions] -->|"test · build · deploy"| LS
  GH -->|"daily export"| SAN
```

The container runs in Mumbai, which is a long way from most of the world. So the whole design aims at one thing: **almost every request should be answered by CloudFront, not by the origin.**

- **Every page is prerendered whole** (Next.js 16 with `cacheComponents`) and sends an `s-maxage`, so CloudFront caches it with a managed policy. A single request-time hole anywhere on a page (`connection()`, a client hook that suspends) would make Next send `private, no-store`, so the shared layout is kept free of them – even the footer's year is cached until New Year. An end-to-end test checks every page's cache header.
- **Publishing clears everything.** A Studio publish revalidates the `"sanity"` tag on the server and invalidates `/*` at the edge, using an IAM user that can only create invalidations on that one distribution. A deploy does the same after the rollout. Approving a comment clears the server and the edge at once, but at the edge only `/blog*`, where comments show.
- **Cookies don't fragment the cache.** A CloudFront Function empties the cookies of GET and HEAD requests, since the managed policy keys on them and an analytics cookie would otherwise give every visitor a copy of their own.
- **RSC requests stay honest.** That policy keys on the query string but not on the `rsc` header, so `proxy.ts` redirects an `_rsc` address that arrives without the header, which would otherwise cache a page's HTML where its RSC payload belongs.
- **Deploys are zero-downtime.** Merging to `main` builds an image, pushes it to Lightsail and rolls it out. Lightsail keeps the old deployment serving until the new one passes `/api/health`, which answers without touching any outside service.

The whole thing runs on a Lightsail Micro (0.25 vCPU, 1 GB) and CloudFront's free plan – about $10 a month. [docs/architecture.md](docs/architecture.md) has the details.

## Performance

- **A JavaScript budget.** Lighthouse CI runs on every pull request, and a page that loads more than 300 KB of compressed JavaScript fails the build. The home page was at about 200 KB when the budget was set.
- **Images in view order.** Pictures in the first view preload; everything else is lazy. Decoration and pictures that only show under the pointer load with `fetchPriority="low"`. Every picture holds its box before it loads, so nothing jumps, and content pictures paint a blurred preview first.
- **One request per animation.** CloudFront's free plan counts every request, cached or not, and the sparkle and shine frames were 44 separate pictures. As two sprite sheets they are two requests: a visit to the home page went from 86 requests to about 43, and every other page sends 16 fewer.
- **Big images go through the optimizer.** The hero's console art went from 765 KB to 176 KB, and a phone gets only the middle of the bezel.
- **Fonts** load through `next/font`, each with a hand-tuned fallback face (`styles/_font-fallbacks.scss`) sized to match it, so nothing moves when the real font arrives.

## Accessibility

The site passes axe and WAVE with no errors, and the tests keep it that way.

- Every page is scanned with axe at desktop and phone widths, in full motion, with the chat open, with each form showing its errors, and after a send.
- `focus.spec.ts` screenshots every control's focus indicator and checks that it changes what it covers by at least 3:1, and that Janice's launcher never hides the control that has focus.
- **Reduced motion is a first-class path.** Under `prefers-reduced-motion: reduce`, every fade, roll and flicker shows in its finished state, looping clips show their poster, and the grid holds at the peak of its glow. Transitions are declared under `no-preference` instead of being cancelled under `reduce`, because a later `transition: none` can lose to a more specific state selector. `reveals.spec.ts` records any fade that still starts.
- Text survives wider letter, word and line spacing set by the reader, overlays make the page behind them `inert`, Escape closes them and returns focus, and every page has exactly one `h1` with headings going down one level at a time.

## Security

- A strict **Content Security Policy** and security headers are set in `next.config.ts`. Violations post to `/api/csp-report` and land in the container's logs.
- Any module that reads a secret or calls a paid service starts with `import "server-only"`, so a client component that imports it fails the build instead of shipping the secret.
- **Comments stay private in a public dataset.** Every comment's document ID sits under `comments.`, which Sanity serves only with a token, so commenters' emails and unapproved comments never leave the server. The daily backup, whose artifacts anyone signed in to GitHub can download, leaves comments out.
- **Least-privilege AWS keys.** The SES user can only send from `contact@macondogames.com`, and the CloudFront user can only create invalidations on one distribution.
- The visitor's address for rate limiting comes from `src/lib/guard/client-ip.ts`, which skips whatever the visitor wrote into `X-Forwarded-For` themselves.
- The WAF's core protections are on, and it blocks an address past 2,000 requests in 5 minutes.
- GitHub Actions are pinned to commit SHAs, the Node base image is pinned by digest, Dependabot keeps them and the npm packages current, `npm audit` gates every PR, and `/.well-known/security.txt` says where to report a problem. `/.well-known/atproto-did` proves the studio's Bluesky account owns the domain, so its handle is `@macondogames.com`.

## Testing and CI/CD

| Check | What it covers |
| --- | --- |
| **Unit tests** (Vitest, 41 files, ~285 tests) | The logic with rules: form validation, the reCAPTCHA check, SES and Kit calls, comment moderation, reply emails and unsubscribes, Janice's knowledge pack, request rules, rate limit and reply links, the chat's keyboard guess, the feed's parsing and merge, the domain redirects and the old blog's spam addresses, the API routes, the press zips and the cache clearing on publish. The edges (`fetch`, SES, Sanity, the Anthropic SDK) are faked with `vi.mock`. |
| **End-to-end tests** (Playwright, 14 specs, ~140 tests, in Chromium and Firefox) | What only a browser shows: axe on every page, the CSP, metadata and internal links, cache headers, the forms and comments, consent, the menu, reveals, frames, the chrome titles' stars, focus rings and the chat. The forms and comments never reach the server and Janice never reaches the model – the fixtures answer for them. |
| **Lighthouse CI** | The 300 KB JavaScript budget and an SEO score of at least 0.9. |
| **Lint and types** | ESLint with zero warnings, and `tsc` against Next's generated route types. |
| **Audit** | `npm audit` fails on any critical advisory in what ships. |

I test features, not lines – a test exists because a visitor, an editor or a crawler would notice the thing it guards breaking. There are no snapshot tests and no tests of static copy.

**Workflows** (`.github/workflows`):

- `test.yml` runs everything above on every pull request. The `main` branch requires it to pass before a merge.
- `deploy.yml` builds the image on every push to `main`, pushes it to Lightsail, rolls it out, invalidates CloudFront and keeps the newest ten images.
- `backup.yml` exports the published Sanity documents daily and keeps 90 days.

## Tech stack

| Area | Tools |
| --- | --- |
| Framework | Next.js 16 (App Router, `cacheComponents`), React 19, TypeScript 6 |
| Styling | Sass modules, Tailwind CSS 4, `next/font` |
| Content | Sanity 6 with an embedded Studio, Portable Text, `next-sanity` Live |
| AI | Claude Haiku 5.5 through the Anthropic SDK, with prompt caching and streaming |
| Email and newsletter | Amazon SES v2, Kit |
| Hosting | AWS Lightsail container service, CloudFront with WAF and a CloudFront Function |
| Testing | Vitest, Playwright, axe-core, Lighthouse CI |
| CI/CD | GitHub Actions, Dependabot |

## Project structure

```
src/
├── app/
│   ├── (site)/            the public site: home, press, blog, contact, privacy, 404 and error pages
│   ├── (studio)/admin/    Sanity Studio, mounted at /admin
│   ├── api/               chat, feed, comments (status, unsubscribe), csp-report, revalidate, health
│   ├── llms.txt/          llms.txt and llms-full.txt for AI tools
│   └── styles/            shared Sass partials: tokens, motion, power-on, frames, theme
├── components/
│   ├── shared/            what the layout renders or more than one page uses:
│   │                      navbar, footer, chat, feed, chrome-letters, channel-change, monitor…
│   ├── home/              hero, features (Steam card), latest intel, newsletter
│   ├── blog/              article body, comments and their form, post list, title
│   ├── press/             factsheet, kit
│   └── contact/ privacy/
├── lib/
│   ├── chat/              Janice: instructions, knowledge pack, request rules
│   ├── comments/          comment IDs, rules, the write client, emails, reply notices
│   ├── guard/             reCAPTCHA, client address, rate limit, body limits
│   ├── first-paint/       scripts inlined before the first paint: frames, arrival, hero opening, consent
│   ├── form/  llms/
│   └── site.ts, structured-data.ts, consent.ts
├── sanity/                schema, Studio sidebar, the Publish and comment actions, the pair input, client and cache helpers
└── proxy.ts               domain and legacy-blog redirects
art/                       source art the scripts cut: Janice's panel, the shine and sparkle frames
e2e/                       Playwright specs and fixtures
scripts/                   art cutting and sprite sheets, share image, GIF-to-video, chat evaluation
```

Components live by who imports them: a component one page uses sits in that page's folder, nested inside the section that uses it, and moves to `shared/` the moment a second page needs it. [AGENTS.md](AGENTS.md) has the full set of rules.

## Running it locally

You'll need Node 22 (see `.nvmrc`) and a Sanity read token. Put at least `SANITY_API_READ_TOKEN` in `.env.local`, then:

```bash
npm ci
npm run dev          # http://localhost:3000, the Studio at /admin
```

Run it through npm rather than `next` directly – `dev` and `build` regenerate the route list first. Every other service is optional locally: without its keys the contact form accepts a message without emailing it, a comment is accepted without being stored, a sign-up is only logged, the feed shows Steam only, and Janice replies that she's offline. [AGENTS.md](AGENTS.md) lists every environment variable and what happens without it.

Local dev reads and writes the same dataset as the live site, so a post published from the local Studio goes live.

### Checks

```bash
npm run lint
npm run typecheck
npm test             # unit tests (Vitest)
npm run test:e2e     # end-to-end tests (Playwright, Chromium and Firefox)
```

Merging to `main` deploys through `.github/workflows/deploy.yml`.

## Credits and license

Designed and built by [Mrinal Mech](https://github.com/mrinalmech), founder of Macondo Games.

The **code** is released under the [MIT License](LICENSE). The **art, screenshots, logos, characters and writing** – everything about Global Steel and Macondo Games – are © Macondo Games, all rights reserved, and are not covered by that license. The fonts belong to their authors under their own licenses.
