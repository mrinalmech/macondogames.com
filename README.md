# macondogames.com

The site of Macondo Games and its game, Global Steel: a Next.js 16 app with
a Sanity blog, served from an AWS Lightsail container service behind CloudFront.

[AGENTS.md](AGENTS.md) is the full guide: how the site is put together, its
environment variables, and the rules for components, styles, images,
accessibility, and tests. Read it before changing anything.

## Running it

Node 22 (see `.nvmrc`). Put at least `SANITY_API_READ_TOKEN` in `.env.local`,
then:

```bash
npm ci
npm run dev          # http://localhost:3000, the Studio at /admin
```

Local dev reads and writes the live blog's dataset, so a post published
from the local Studio goes live.

## Checks

```bash
npm run lint
npm run typecheck
npm test             # unit tests (Vitest)
npm run test:e2e     # end-to-end tests (Playwright, Chromium and Firefox)
```

The Test workflow runs all of them on every pull request, along with an npm
audit and the Lighthouse budget in `lighthouserc.cjs`.

## Shipping

Merging to `main` deploys through `.github/workflows/deploy.yml`. The published
blog posts are backed up daily by `.github/workflows/backup.yml`.
