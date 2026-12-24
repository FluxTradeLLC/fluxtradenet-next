import type { MetadataRoute } from "next";
import { loadVisibleRules } from "@/lib/analyzer/load-rules";
import { BACKTEST_SLUGS } from "@/lib/backtests";
import { SITE_URL } from "@/lib/seo";
import { isHiddenBacktestSlug } from "@/lib/strategies";

/** Pages worth finding in a search. Sign-in, account and checkout pages aren't. */
const PAGES = [
  "/",
  "/pricing",
  "/backtests/explorer",
  "/downloads",
  "/strategy-settings",
  "/stream",
  "/affiliates",
  "/support",
  "/terms",
  "/policies",
  "/disclaimers",
  "/analyzer",
  "/analyzer/methodology",
  "/analyzer/sample-report",
  "/analyzer/pricing",
  "/analyzer/privacy",
  "/analyzer/terms",
  "/analyzer/disclaimer",
];

export default function sitemap(): MetadataRoute.Sitemap {
  const backtests = Object.keys(BACKTEST_SLUGS).filter((slug) => !isHiddenBacktestSlug(slug));
  const firms = loadVisibleRules().filter((rules) => rules.status === "public");
  return [
    ...[...PAGES, ...backtests.map((slug) => `/backtests/${slug}`)].map((path) => ({ url: `${SITE_URL}${path}` })),
    ...firms.map((rules) => ({
      url: `${SITE_URL}/analyzer/rules/${rules.id}`,
      lastModified: rules.lastVerified ?? undefined,
    })),
  ];
}
