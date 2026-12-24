import type { ComponentType } from "react";
import { BlogPostCointegratedPairs } from "@/components/blog/posts/BlogPostCointegratedPairs";
import { BlogPostFluxPivot } from "@/components/blog/posts/BlogPostFluxPivot";
import { BlogPostFluxSignal } from "@/components/blog/posts/BlogPostFluxSignal";
import { BlogPostFluxTrident } from "@/components/blog/posts/BlogPostFluxTrident";
import { BlogPostORB } from "@/components/blog/posts/BlogPostORB";
import { BlogPostPropFirmDrawdown } from "@/components/blog/posts/BlogPostPropFirmDrawdown";
import { BlogPostPropFirmFailure } from "@/components/blog/posts/BlogPostPropFirmFailure";
import { BlogPostPropFirmHiddenCosts } from "@/components/blog/posts/BlogPostPropFirmHiddenCosts";
import openingRangeBreakout from "@/content/blog/articles/opening-range-breakout-futures.json";
import renkoAbc from "@/content/blog/articles/renko-trading-strategy-abc-pattern.json";
import nr7InsideBar from "@/content/blog/articles/nr7-inside-bar-breakout-strategy.json";
import vwap from "@/content/blog/articles/vwap-trading-strategy-futures.json";
import confluenceChecklist from "@/content/blog/articles/orb-indicator-confluence-checklist.json";
import tradeCopier from "@/content/blog/articles/ninjatrader-trade-copier-multiple-accounts.json";
import mnqVsNq from "@/content/blog/articles/mnq-vs-nq-tick-value-position-size.json";
import bestTimeToTrade from "@/content/blog/articles/best-time-to-day-trade-nasdaq-futures.json";
import readABacktest from "@/content/blog/articles/how-to-read-a-trading-strategy-backtest.json";
import consistencyRule from "@/content/blog/articles/prop-firm-consistency-rule-explained.json";
import cointegratedPairs from "@/content/blog/cointegratedPairs.json";
import fluxPivot from "@/content/blog/fluxPivot.json";
import fluxSignal from "@/content/blog/fluxSignal.json";
import fluxTrident from "@/content/blog/fluxTrident.json";
import orb from "@/content/blog/orb.json";
import propFirmDrawdown from "@/content/blog/propFirmDrawdown.json";
import propFirmFailure from "@/content/blog/propFirmFailure.json";
import propFirmHiddenCosts from "@/content/blog/propFirmHiddenCosts.json";
import type { Article } from "@/lib/blog-article";

type BlogSeo = {
  title: string;
  description: string;
  keywords: string;
};

export type BlogPostEntry = {
  slug: string;
  seo: BlogSeo;
  /**
   * Listed posts are on the blog page and in the sitemap. The rest still open at
   * their address: most are about strategies no longer offered, and
   * prop-firm-hidden-costs has the firms' profit split wrong.
   */
  listed?: boolean;
} & ({ component: ComponentType; article?: never } | { article: Article; component?: never });

/** In the order the blog page shows them. To add one, write its JSON file and list it here. */
export const articles: Article[] = [
  openingRangeBreakout,
  renkoAbc,
  nr7InsideBar,
  vwap,
  confluenceChecklist,
  tradeCopier,
  mnqVsNq,
  bestTimeToTrade,
  readABacktest,
  consistencyRule,
];

export const blogPosts: BlogPostEntry[] = [
  ...articles.map((article) => ({ slug: article.slug, seo: article.seo, article, listed: true })),
  {
    slug: "flux-trident-strategy",
    seo: fluxTrident.seo,
    component: BlogPostFluxTrident,
  },
  {
    slug: "flux-signal-strategy",
    seo: fluxSignal.seo,
    component: BlogPostFluxSignal,
  },
  {
    slug: "flux-pivot-strategy",
    seo: fluxPivot.seo,
    component: BlogPostFluxPivot,
  },
  {
    slug: "prop-firm-hidden-costs",
    seo: propFirmHiddenCosts.seo,
    component: BlogPostPropFirmHiddenCosts,
  },
  {
    slug: "prop-firm-failure",
    listed: true,
    seo: propFirmFailure.seo,
    component: BlogPostPropFirmFailure,
  },
  {
    slug: "cointegrated-pairs-trading",
    seo: cointegratedPairs.seo,
    component: BlogPostCointegratedPairs,
  },
  {
    slug: "prop-firm-drawdown-trap",
    listed: true,
    seo: propFirmDrawdown.seo,
    component: BlogPostPropFirmDrawdown,
  },
  {
    slug: "orb-strategy",
    seo: orb.seo,
    component: BlogPostORB,
  },
];

const blogPostsBySlug = Object.fromEntries(
  blogPosts.map((post) => [post.slug, post]),
) as Record<string, BlogPostEntry>;

export function getBlogPost(slug: string) {
  return blogPostsBySlug[slug];
}
