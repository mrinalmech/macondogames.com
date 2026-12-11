import type { NextConfig } from "next";
import { sanity } from "next-sanity/live/cache-life";

const sassLoader = {
  loader: "sass-loader",
  options: {
    // Sanity depends on the npm package `motion`. With the webpack importer
    // on, `@use "motion"` loads that package instead of styles/_motion.scss.
    // Partials resolve through loadPaths. The Tailwind `@import` keeps its
    // `.css` suffix, so Sass leaves it for the Tailwind loader.
    webpackImporter: false,
    sassOptions: {
      // Compressed output turns `@import "..."` into `@import"..."`
      // which Tailwind does not treat as an import.
      style: "expanded",
      // So a module can `@use "motion"` the same way a partial `@use`s "tokens".
      loadPaths: ["src/app/styles"],
    },
  },
};

const isDev = process.env.NODE_ENV === "development";

// Enforced since a week of Report-Only reports from the live site
// (Dec 4–9, 2026) showed only reCAPTCHA's eval. Violations still post to
// /api/csp-report, so a new one shows up in the logs.
const csp = {
  "default-src": ["'self'"],
  // Next writes each page's data as inline scripts that differ per page, so
  // they cannot be hashed. A nonce would make every page render per request
  // and give up the cached shells. React needs eval in development, and
  // reCAPTCHA's recaptcha__en.js calls window.eval on the live site. Blocking
  // it risks failing real visitors on the contact form, the newsletter, and
  // the chat. With 'unsafe-inline' already allowed, eval adds little.
  "script-src": [
    "'self'",
    "'unsafe-inline'",
    "'unsafe-eval'",
    "https://www.googletagmanager.com",
    "https://www.google.com/recaptcha/",
    "https://www.gstatic.com/recaptcha/",
  ],
  // React style props and next/font write inline styles.
  "style-src": ["'self'", "'unsafe-inline'"],
  // The feed falls back to a plain img for hosts next/image cannot allowlist,
  // and GA sends some hits as image requests.
  "img-src": ["'self'", "data:", "blob:", "https:"],
  "font-src": ["'self'"],
  // The blog's clips play from Sanity's CDN.
  "media-src": ["'self'", "https://cdn.sanity.io"],
  "connect-src": [
    "'self'",
    // The dev server's hot-reload socket.
    ...(isDev ? ["ws:"] : []),
    // Sanity Live listens for new posts.
    "https://*.api.sanity.io",
    "https://*.apicdn.sanity.io",
    "https://*.google-analytics.com",
    "https://*.analytics.google.com",
    "https://*.googletagmanager.com",
    "https://www.google.com/recaptcha/",
  ],
  // The reCAPTCHA frame.
  "frame-src": [
    "https://www.google.com/recaptcha/",
    "https://recaptcha.google.com/recaptcha/",
  ],
  "object-src": ["'none'"],
  "base-uri": ["'self'"],
  "form-action": ["'self'"],
  "frame-ancestors": ["'none'"],
  // report-to is the Reporting API. Browsers without it use report-uri.
  "report-uri": ["/api/csp-report"],
  "report-to": ["csp"],
};

const cspValue = Object.entries(csp)
  .map(([directive, sources]) => `${directive} ${sources.join(" ")}`)
  .join("; ");

const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()" },
  // frame-ancestors covers this in current browsers. Older ones read only this.
  { key: "X-Frame-Options", value: "DENY" },
  // A year, subdomains included. Every web name (www, blog) is on CloudFront
  // over HTTPS, and the other records are mail and certificate checks. A new
  // subdomain must serve HTTPS, or browsers that know this header refuse it.
  ...(isDev ? [] : [{ key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" }]),
];

const nextConfig: NextConfig = {
  // The dev badge is fixed near the bottom edge. iOS Safari tints its toolbar
  // from such elements, so dev showed a black strip the live site lacks.
  // Compile and runtime errors still show.
  devIndicators: false,
  // No need to tell every visitor which framework serves the site.
  poweredByHeader: false,
  async headers() {
    return [
      {
        // Everything but the Studio.
        source: "/:path((?!admin(?:/|$)).*)",
        headers: [
          ...securityHeaders,
          // A page another site opens cannot reach back into this one, or
          // the reverse. Left off the Studio, whose sign-in may use a popup.
          { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
          { key: "Content-Security-Policy", value: cspValue },
          { key: "Reporting-Endpoints", value: 'csp="/api/csp-report"' },
        ],
      },
      {
        // Sanity Studio loads its own scripts and styles and talks to
        // Sanity's APIs, so it gets only the rules that cannot break it.
        source: "/admin/:path*",
        headers: [
          ...securityHeaders,
          {
            key: "Content-Security-Policy",
            value: "object-src 'none'; base-uri 'self'; frame-ancestors 'none'",
          },
        ],
      },
      {
        // Proves the studio's Bluesky account owns the domain, so its handle
        // can be @macondogames.com. The file has no extension, so Next would
        // send it as a download; Bluesky reads it as plain text.
        source: "/.well-known/atproto-did",
        headers: [{ key: "Content-Type", value: "text/plain; charset=utf-8" }],
      },
    ];
  },
  // A minimal server for the container. public and .next/static are copied
  // in the image; server.js serves them.
  output: "standalone",
  // Lets a phone on the home network load the dev server's assets and
  // hot-reload socket by LAN address. Development only.
  allowedDevOrigins: ["192.168.*.*"],
  images: {
    // Logos ask for 90. The default list is only 75, and the optimizer
    // rejects a quality that is not listed here.
    qualities: [75, 90],
    // Next's defaults plus 1440 and 1600. The defaults jump from 1200 to
    // 1920, so a phone at 1.75x or 2x asking for about 1300 to 1500 pixels,
    // such as Janice's sprite sheet on every page, got the 1920 file.
    deviceSizes: [640, 750, 828, 1080, 1200, 1440, 1600, 1920, 2048, 3840],
    remotePatterns: [
      {
        protocol: "https",
        hostname: "cdn.sanity.io",
        pathname: "/images/**",
      },
      {
        protocol: "https",
        hostname: "clan.fastly.steamstatic.com",
        pathname: "/images/**",
      },
      // The game's capsule on the home page's Steam card.
      {
        protocol: "https",
        hostname: "shared.fastly.steamstatic.com",
        pathname: "/store_item_assets/steam/apps/1073970/**",
      },
      {
        protocol: "https",
        hostname: "**.cdninstagram.com",
        pathname: "/v/**",
      },
    ],
  },
  // Published posts stay cached until Sanity Live invalidates them.
  cacheLife: {
    default: sanity,
  },
  cacheComponents: true,
  partialPrefetching: true,
  // proxy.ts has to see the _rsc parameter and the rsc header, which Next
  // otherwise strips before it runs, to keep a page's HTML out of CloudFront's
  // cache under its RSC address. The site has no rewrites, locales, or
  // trailing slashes, so nothing else the flag changes applies here.
  skipProxyUrlNormalize: true,
  experimental: {
    // Remind about security upgrades during dev and build.
    agentUpgrade: "security",
    // Sass is compiled by the loaders below so it finishes before Tailwind.
    turbopackUseBuiltinSass: false,
    // Styles arrive in the HTML instead of 3 or 4 render-blocking requests,
    // which cost a first visit on mobile about half a second. The CSS is about
    // 20 KB compressed, and most visitors are first visits.
    inlineCss: true,
  },
  turbopack: {
    rules: {
      "*.css": {
        // *.css also matches *.module.css. Leave those to the module rule.
        condition: { not: { path: /\.module\.css$/ } },
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
      // Loaders run right to left: Sass first, then Tailwind.
      "**/globals.scss": {
        loaders: ["@tailwindcss/turbopack", sassLoader],
        as: "*.css",
      },
      "**/*.module.scss": {
        loaders: [sassLoader],
        as: "*.module.css",
      },
    },
  },
};

export default nextConfig;
