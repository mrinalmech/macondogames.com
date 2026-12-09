import type { Metadata, Viewport } from "next";
import { Michroma, VT323 } from "next/font/google";
import localFont from "next/font/local";
import { Suspense } from "react";
import { ChannelChange } from "@/components/shared/channel-change/channel-change";
import { Chat } from "@/components/shared/chat/chat";
import { ChromeFilters } from "@/components/shared/chrome-letters/chrome-letters";
import { ConsentBanner } from "@/components/shared/consent-banner/consent-banner";
import { FirstPaintScript } from "@/components/shared/first-paint-script/first-paint-script";
import { CopyrightYear, YearFallback } from "@/components/shared/footer/copyright-year";
import { Footer } from "@/components/shared/footer/footer";
import { GoogleAnalytics } from "@/components/shared/google-analytics/google-analytics";
import { Navbar } from "@/components/shared/navbar/navbar";
import { PerspectiveGrid } from "@/components/shared/perspective-grid/perspective-grid";
import { arrivalScript } from "@/lib/first-paint/arrival";
import { consentScript } from "@/lib/first-paint/consent-script";
import { heroOpeningScript } from "@/lib/first-paint/hero-opening";
import { frameRevealScript } from "@/lib/first-paint/frame-reveal";
import { site } from "@/lib/site";
import "../globals.scss";

// Both faces load here so every route preloads them; a call inside a
// component is never preloaded. "block" holds the text back for the short
// wait instead of painting it in a fallback face and swapping. The hidden
// text is still laid out in the fallback, so each falls back to a face sized
// to match it (styles/_font-fallbacks.scss), and nothing moves on the swap.
const vcr = VT323({
  weight: "400",
  subsets: ["latin"],
  variable: "--font-vt323",
  display: "block",
  adjustFontFallback: false,
  fallback: ["VT323 Fallback"],
});

// The chrome headings. Every page has one.
const commando = localFont({
  src: "../fonts/commando.ttf",
  variable: "--font-commando",
  adjustFontFallback: false,
  fallback: ["Commando Fallback"],
  display: "block",
});

// Janice's TALK / CLOSE button, in the wide engraved capitals of the READ
// MORE plates. The button is on every page.
const plateFont = Michroma({
  weight: "400",
  subsets: ["latin"],
  variable: "--font-plate",
  display: "block",
});

// Runs in <head> while the page is parsed, before the first paint, as one
// script. Each part still runs if another throws, and the error still shows.
const firstPaintScript = [
  // Holds back a frame still loading.
  frameRevealScript,
  // Marks a visit that lands below the hero.
  arrivalScript,
  // Shows the server's cookie banner to a visitor with no answer yet.
  consentScript,
  // Starts the home hero's opening without waiting for hydration.
  heroOpeningScript,
]
  .map((part) => `try{${part}}catch(error){setTimeout(()=>{throw error})}`)
  .join("\n");

// Mobile browsers tint their toolbar to match the black header.
export const viewport: Viewport = {
  themeColor: "#000000",
};

export const metadata: Metadata = {
  title: {
    default: site.name,
    template: `%s | ${site.name}`,
  },
  description: site.description,
  // Share tags need absolute URLs. opengraph-image.jpg in this folder is the
  // picture every page shares unless it names its own.
  metadataBase: new URL(site.url),
  openGraph: {
    type: "website",
    siteName: site.name,
    locale: "en_US",
  },
  twitter: {
    card: "summary_large_image",
    site: "@macondogames_in",
  },
  icons: {
    icon: { url: "/icon.png", sizes: "512x512", type: "image/png" },
    apple: { url: "/apple-icon.png", sizes: "512x512", type: "image/png" },
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${vcr.variable} ${commando.variable} ${plateFont.variable}`}
      suppressHydrationWarning
    >
      <head>
        <FirstPaintScript html={firstPaintScript} />
      </head>
      <body className="min-h-dvh">
        {/* The page paints the blue over the black body. overflow-clip keeps
            the grid inside the page, so its overrun neither lengthens the page
            nor shows in a pull past the footer, and unlike hidden it leaves the
            grid and header sticky. The clip-path makes the page one layer, so
            the cookie banner stays above the navbar and its open menu. */}
        <div data-page data-nosnippet="" className="relative flex min-h-dvh flex-col overflow-clip bg-(--background) [clip-path:inset(0)]">
          <PerspectiveGrid />
          {/* Every page's chrome title reads these filters. One copy keeps
              the ids unique, with hidden pages still mounted. */}
          <ChromeFilters />
          <a
            href="#content"
            className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-[80] focus:bg-panel focus:px-3 focus:py-2 focus:text-signal"
          >
            Skip to content
          </a>
          <Suspense
            fallback={
              <div className="h-(--header-block)" />
            }
          >
            <Navbar />
          </Suspense>
          <div id="content" className="relative z-[3] -mt-(--header-block) flex flex-1 flex-col">
            {children}
          </div>
          <ChannelChange />
          <Footer
            year={
              <Suspense fallback={<YearFallback />}>
                <CopyrightYear />
              </Suspense>
            }
          />
        </div>
        <ConsentBanner />
        <Chat />
        <GoogleAnalytics />
      </body>
    </html>
  );
}
