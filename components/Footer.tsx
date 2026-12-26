import Image from "next/image";
import Link from "next/link";
import { CookieSettingsButton } from "@/components/CookieBanner";
import { s } from "@/lib/strings";

const footerLinks = {
    Product: [
    { label: "Pricing", href: "/pricing" },
    { label: "Backtest Explorer", href: "/backtests/explorer" },
    { label: "Trade Analyzer", href: "/analyzer" },
    { label: "Downloads", href: "/downloads" },
    { label: "Live Stream", href: "/stream" },
  ],
  Company: [
    { label: "Blog", href: "/blog" },
    { label: "Affiliates", href: "/affiliates" },
    { label: "Support", href: "/support" },
    { label: "YouTube", href: "https://www.youtube.com/@FluxTradeLLC" },
  ],
  Legal: [
    { label: "Terms", href: "/terms" },
    { label: "Privacy", href: "/privacy" },
    { label: "Policies", href: "/policies" },
    { label: "Disclaimers", href: "/disclaimers" },
    { label: "Strategy Settings", href: "/strategy-settings" },
    { label: "Sitemap", href: "/sitemap.xml" },
  ],
};

export function Footer() {
  const year = new Date().getFullYear();

  return (
    <footer className="border-t border-border bg-surface">
      <div className="mx-auto max-w-7xl px-6 py-16 lg:px-8">
        <div className="grid gap-12 lg:grid-cols-5">
          <div className="lg:col-span-2">
            <Link href="/" className="flex items-center gap-3">
              <Image
                src="/logo.png"
                alt="FluxTrade logo"
                width={40}
                height={40}
                className="h-9 w-auto"
              />
              <span className="text-lg font-bold italic">FluxTrade</span>
            </Link>
            <p className="mt-4 max-w-sm text-sm leading-relaxed text-muted">
              Advanced trading software and subscription-based tools for traders
              and institutions. Reliable, robust, and built for the markets.
            </p>
            <a
              href="https://discord.com/invite/239t9xcrxV"
              target="_blank"
              rel="noopener noreferrer"
              className="mt-6 inline-flex items-center gap-2 rounded-lg border border-border px-4 py-2 text-sm text-muted transition-colors hover:border-flux-green-icon/40 hover:text-flux-green-icon ml-26"
            >
              <svg className="h-4 w-4" viewBox="0 0 24 24" fill="currentColor">
                <path d="M20.317 4.37a19.791 19.791 0 0 0-4.885-1.515.074.074 0 0 0-.079.037c-.21.375-.444.864-.608 1.25a18.27 18.27 0 0 0-5.487 0 12.64 12.64 0 0 0-.617-1.25.077.077 0 0 0-.079-.037A19.736 19.736 0 0 0 3.677 4.37a.07.07 0 0 0-.032.027C.533 9.046-.32 13.58.099 18.057a.082.082 0 0 0 .031.057 19.9 19.9 0 0 0 5.993 3.03.078.078 0 0 0 .084-.028 14.09 14.09 0 0 0 1.226-1.994.076.076 0 0 0-.041-.106 13.107 13.107 0 0 1-1.872-.892.077.077 0 0 1-.008-.128 10.2 10.2 0 0 0 .372-.292.074.074 0 0 1 .077-.01c3.928 1.793 8.18 1.793 12.062 0a.074.074 0 0 1 .078.01c.12.098.246.198.373.292a.077.077 0 0 1-.006.127 12.299 12.299 0 0 1-1.873.892.077.077 0 0 0-.041.107c.36.698.772 1.362 1.225 1.993a.076.076 0 0 0 .084.028 19.839 19.839 0 0 0 6.002-3.03.077.077 0 0 0 .032-.054c.5-5.177-.838-9.674-3.549-13.66a.061.061 0 0 0-.031-.03zM8.02 15.33c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.956-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.956 2.418-2.157 2.418zm7.975 0c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.955-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.946 2.418-2.157 2.418z" />
              </svg>
              Join Free Discord
            </a>
            <div
              className="trustpilot-widget mt-6 max-w-sm"
              data-locale="en-US"
              data-template-id="56278e9abfbbba0bdcd568bc"
              data-businessunit-id="6924855d34e60d463bf9b72e"
              data-style-height="52px"
              data-style-width="100%"
              data-theme="dark"
              data-token="3b1038c5-8231-4116-a967-4fabb018bc5c"
            >
              <a
                href="https://www.trustpilot.com/review/fluxtrade.net"
                target="_blank"
                rel="noopener noreferrer"
              >
                Trustpilot
              </a>
            </div>
          </div>

          {Object.entries(footerLinks).map(([category, links]) => (
            <div key={category}>
              <h3 className="text-sm font-semibold text-white">{category}</h3>
              <ul className="mt-4 space-y-3">
                {links.map((link) => (
                  <li key={link.label}>
                    <Link
                      href={link.href}
                      // The sitemap is a file, so there is no page to load ahead.
                      prefetch={link.href.endsWith(".xml") ? false : undefined}
                      className="text-sm text-muted transition-colors hover:text-flux-green"
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
                {category === "Legal" && (
                  <li>
                    <CookieSettingsButton className="cursor-pointer text-sm text-muted transition-colors hover:text-flux-green" />
                  </li>
                )}
              </ul>
            </div>
          ))}
        </div>

        <div className="mt-12 space-y-6 border-t border-border pt-8">
          <div className="space-y-4">
            <p className="text-xs leading-relaxed text-muted/70">
              <span className="font-semibold text-muted/80">
                {s("footer.disclaimers")}:{" "}
              </span>
              {s("footer.disclaimer1")}.
            </p>
            <p className="text-xs leading-relaxed text-muted/70">
              <span className="font-semibold text-muted/80">
                {s("footer.hypotheticalPerformanceDisclosure")}:{" "}
              </span>
              {s("footer.disclaimer2")}
            </p>
            <p className="text-xs leading-relaxed text-muted/70">
              <span className="font-semibold text-muted/80">
                {s("footer.liveTradingRoomDisclosure")}:{" "}
              </span>
              {s("streaming.disclaimer")}
            </p>
            <p className="text-xs leading-relaxed text-muted/70">
              <span className="font-semibold text-muted/80">
                {s("footer.testimonialDisclosure")}:{" "}
              </span>
              {s("footer.disclaimer3")}
            </p>
          </div>
          <p className="text-xs text-muted/50">
            {s("footer.copyright", { year })}
          </p>
        </div>
      </div>
    </footer>
  );
}
