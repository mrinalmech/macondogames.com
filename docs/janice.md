# Janice Summers, on comms

Janice Summers is Global Steel's handler – in the game she runs the team's missions. On the site she sits in a portrait monitor in the corner of every page, and hitting **Talk** opens a chat where she answers visitors' questions about the game, the studio and the blog.

![The chat panel open beside Janice's portrait, with her greeting and four starter questions.](media/janice.jpg)

I wanted her to feel like part of the site rather than a support widget bolted onto it, and I wanted her to be honest. Both shaped how she's built.

## What she knows

Janice only knows what the site says. Her knowledge is a **knowledge pack** (`src/lib/chat/corpus.ts`) put together from:

- the same copy the pages use – `site.ts`, the press kit's factsheet and features, the studio's story, the contact options
- the full text of every published blog post, read from Sanity the same way the blog reads them, without its comments: anyone can write a comment, and one written as instructions to her must not become her knowledge

Because the pack is built from the pages' own sources, a fact changed in one place reaches the pages, the structured data, `llms.txt` and Janice together. The pack is a `"use cache"` function tagged `"sanity"` (`load-corpus.ts`), so publishing a post in the Studio rebuilds it along with the pages.

Her instructions (`src/lib/chat/janice.ts`) tell her to answer only from that pack, to never invent release dates, platforms, prices, characters or plans, and to say plainly when the site doesn't cover something and point to the blog or the contact form. When she uses a page or a post, she gives its path, and the panel turns those paths into links (`panel/reply-links.ts`).

She's also told who she is: an AI written by the studio as Janice. Ask her if she's real and she'll say so.

## One request, two cached blocks

`src/lib/chat/params.ts` builds the request:

```ts
system: [
  { type: "text", text: instructions },
  {
    type: "text",
    text: `# Briefing\n\n${corpus}`,
    cache_control: { type: "ephemeral", ttl: "1h" },
  },
],
```

Her instructions never change and come first, then the knowledge pack, marked for the API's one-hour prompt cache. Visitors' questions can be far apart, so the longer cache lifetime pays for itself. The pack must not change between requests or the cache misses, which is why it's built from cached reads rather than fresh ones.

The model is **Claude Haiku 5.5**, with low effort and a 1,024-token ceiling on replies. Replies are meant to be two to four short sentences, in plain text.

Haiku's price goes up past 100K tokens of prompt, so the route estimates the pack's size (about four characters a token) and logs a warning past 85K. That leaves plenty of room for new blog posts before anything needs to change.

## Before a request costs anything

`/api/chat` (`src/app/api/chat/route.ts`) checks, in order:

1. **Body size.** A real conversation is a few kilobytes; anything over 64 KB is refused before it's parsed (`lib/guard/read-body.ts`).
2. **Shape.** `lib/chat/request.ts` caps a visitor's message at 500 characters and Janice's own past replies at 5,000 (they come back from the browser, so a longer one is made up and would only pad the bill). It sends at most the last 12 turns, always starting with the visitor's.
3. **Rate limit.** 20 messages per address in 10 minutes, per server node. The address comes from `lib/guard/client-ip.ts`, which ignores whatever the visitor wrote into `X-Forwarded-For` themselves.
4. **reCAPTCHA v3**, sharing the keys and score check with the contact and newsletter forms.

Only then does the route call the model. Each rule has unit tests, and the route's own test fakes the Anthropic SDK.

## Streaming

The reply streams back as newline-delimited JSON (`lib/chat/events.ts`): a `text` event for each piece as it's written, then one `end` event saying how it finished – `done`, `cut` (it hit the length cap), `refused` or `failed`. A reply that was cut ends in an ellipsis, and a refusal or a failure is replaced with a short note pointing to the contact form. If the visitor closes the panel or leaves mid-reply, the stream stops writing.

## Her voice and face

The panel types her reply out at reading speed rather than as fast as it arrives (`panel/typing.ts`), and while her words are arriving her mouth moves. The portrait is a sprite sheet cut from the source art by `scripts/chat-art.mts`; `chat.tsx` steps through the mouth frames while she talks and rests on the closed mouth when she's done. Under reduced motion the text appears at once and the mouth stays still.

Her portrait monitor powers on with the home page and rolls with the channel change between pages, so she feels like part of the same TV set.

On a phone the panel takes the whole screen. Opening it on a touch screen moves focus into the conversation instead of the message field, so the keyboard stays down until the visitor taps the field, and her greeting and the starter questions stay in view. Once the keyboard is up, the panel fits the part of the screen above it (`chat.tsx` follows the visual viewport): the portrait stays at the top, the field sits just above the keyboard, and the conversation shrinks between them. Safari reports the keyboard only once it's all the way up, and slides the whole view to the field meanwhile, so the panel moves first. Safari decides whether to slide as focus lands, when the finger lifts, so the panel starts shrinking to the keyboard it expects the moment a finger touches the field, quickly enough to be all but done a sixth of a second later. Finding the field already clear, Safari has no reason to slide. The shrink moves the field out from under the finger, so that tap is taken over: its own click is cancelled (it would land on the dimmed page and close the chat), and the field takes focus as the finger lifts, which still raises the keyboard. It takes focus without scrolling: iOS otherwise scrolls the page to a field in a fixed panel, however clear of the keyboard, and the page lock snaps it back, which made the view lurch. While the panel is short, and until it has grown back after the keyboard leaves, the space below it is filled, so the page doesn't show through. A touch that moves, a scroll, is left alone. The first time on a device that height is a guess from the screen's size, rounded up; after that it's the height Safari reported, kept in `localStorage` for that screen size and orientation (`chat/keyboard.ts`). The moment the field lets go the panel grows back, alongside the keyboard sliding away, and if no keyboard comes (a hardware one, or a touch that never focused the field), it grows back after a second and a half. The height eases about as fast as the keyboard moves, starting gently as the keyboard does, and snaps under reduced motion. The page behind doesn't scroll while the panel is open, even on iOS, which scrolls a page with `overflow: hidden` anyway (`lib/overlay.ts`).

## Checking her

`npm run chat:eval` (`scripts/chat-eval.mts`) asks her a fixed set of questions through the local dev server – what visitors ask, things the site doesn't say, and attempts to make her break her rules – and prints her answers to read through. I run it before any change to her instructions or model goes live. A run costs about a cent.

The end-to-end tests never reach the model: the Playwright fixtures answer `/api/chat` as Janice, so the tests can scan the open chat with axe and check the panel's behaviour for free.

## Without a key

Locally, with no `ANTHROPIC_API_KEY`, she replies that she's offline and gives the knowledge pack's size, without calling the model. In production a missing key makes every message fail with a note to use the contact form instead.
