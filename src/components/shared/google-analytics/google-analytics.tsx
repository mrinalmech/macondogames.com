"use client";

import Script from "next/script";
import { useEffect } from "react";
import { gaId, gaScript, grantAnalytics, revokeAnalytics } from "@/lib/analytics";
import { useConsent } from "@/lib/consent";

// Nothing from Google loads until the visitor accepts. Page views on
// client-side navigation come from the stream's enhanced measurement,
// which watches browser history.
export function GoogleAnalytics() {
  const consent = useConsent();

  useEffect(() => {
    if (!gaId) return;
    if (consent === "granted") grantAnalytics();
    else if (consent === "denied") revokeAnalytics();
  }, [consent]);

  if (!gaId || consent !== "granted") return null;

  return <Script src={gaScript} strategy="afterInteractive" />;
}
