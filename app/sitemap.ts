import type { MetadataRoute } from "next";
import { groupByFirm } from "@/lib/analyzer/firms";
import { loadVisibleRules } from "@/lib/analyzer/load-rules";
import { BACKTEST_SLUGS } from "@/lib/backtests";
import { blogPosts } from "@/lib/blog";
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
  "/privacy",
  "/policies",
  "/disclaimers",
  "/blog",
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
  const accounts = loadVisibleRules().filter((rules) => rules.status === "public");
  return [
    ...[
      ...PAGES,
      ...backtests.map((slug) => `/backtests/${slug}`),
      ...blogPosts.filter((post) => post.listed).map((post) => `/blog/${post.slug}`),
    ].map((path) => ({ url: `${SITE_URL}${path}` })),
    ...groupByFirm(accounts).map((firm) => ({
      url: `${SITE_URL}/analyzer/rules/${firm.slug}`,
      lastModified: firm.accounts.flatMap(({ lastVerified }) => lastVerified ?? []).sort().at(-1),
    })),
    ...accounts.map((rules) => ({
      url: `${SITE_URL}/analyzer/rules/${rules.id}`,
      lastModified: rules.lastVerified ?? undefined,
    })),
  ];
}
