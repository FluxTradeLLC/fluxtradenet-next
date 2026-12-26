"use client";

import Link from "next/link";
import { useEffect, useSyncExternalStore } from "react";
import { contentLinkClass } from "@/lib/content-ui";
import {
  checkRegion,
  getConsent,
  isBannerOpen,
  reopenBanner,
  setConsent,
  subscribeConsent,
} from "@/lib/cookie-consent";

export function CookieBanner() {
  const open = useSyncExternalStore(subscribeConsent, isBannerOpen, () => false);
  const consent = useSyncExternalStore(subscribeConsent, getConsent, () => null);

  useEffect(() => {
    void checkRegion();
  }, []);

  if (!open) return null;

  // Both answers look the same, so neither is pushed.
  const button = "btn-secondary flex-1 px-5 py-2 text-sm";
  return (
    <section
      aria-label="Cookie choices"
      className="fixed inset-x-4 bottom-4 z-50 rounded-xl border border-border bg-surface-elevated p-5 shadow-2xl sm:right-auto sm:max-w-sm print:hidden"
    >
      <p className="text-sm leading-relaxed text-muted">
        {consent === "granted"
          ? "Google Analytics cookies are on. They show us which pages people visit. Can we keep using them?"
          : "Can we use Google Analytics cookies to see which pages people visit? They stay off unless you accept."}{" "}
        <Link href="/privacy" className={contentLinkClass}>
          Privacy Policy
        </Link>
      </p>
      <div className="mt-4 flex gap-3">
        <button type="button" className={button} onClick={() => setConsent("denied")}>
          Decline
        </button>
        <button type="button" className={button} onClick={() => setConsent("granted")}>
          Accept
        </button>
      </div>
    </section>
  );
}

export function CookieSettingsButton({ className }: { className?: string }) {
  return (
    <button type="button" className={className} onClick={reopenBanner}>
      Cookie settings
    </button>
  );
}
