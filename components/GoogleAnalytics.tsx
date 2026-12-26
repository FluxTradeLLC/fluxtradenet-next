"use client";

import Script from "next/script";
import { usePathname } from "next/navigation";
import { useEffect, useSyncExternalStore } from "react";
import { GA_ID, stopTracking, trackPageView } from "@/lib/analytics";
import { getConsent, subscribeConsent } from "@/lib/cookie-consent";

/** Nothing is loaded from Google until the visitor accepts, or is somewhere we needn't ask. */
export function GoogleAnalytics() {
  const pathname = usePathname();
  const consent = useSyncExternalStore(subscribeConsent, getConsent, () => null);

  useEffect(() => {
    if (consent === "granted") trackPageView();
    if (consent === "denied") stopTracking();
  }, [consent, pathname]);

  if (consent !== "granted") return null;
  return <Script src={`https://www.googletagmanager.com/gtag/js?id=${GA_ID}`} strategy="afterInteractive" />;
}
