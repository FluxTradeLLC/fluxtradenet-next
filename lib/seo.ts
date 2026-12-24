import type { Metadata } from "next";

/** The address the site redirects to, so the one search engines should list. */
export const SITE_URL = "https://www.fluxtrade.net";

/** Shown in link previews. */
export const PREVIEW_IMAGE = {
  url: `${SITE_URL}/social-preview.png`,
  width: 1200,
  height: 630,
  alt: "FluxTrade: automated strategies and indicators for NinjaTrader",
};

/**
 * Spread this into every page's openGraph. Next.js replaces the layout's
 * openGraph with the page's rather than merging them, which drops the image.
 */
export const SHARED_OPEN_GRAPH = {
  siteName: "FluxTrade",
  images: [PREVIEW_IMAGE],
  locale: "en_US",
  type: "website" as const,
};

type Page = {
  /** Starts with "/". */
  path: string;
  title: string;
  description: string;
  /** False keeps the page out of search results. */
  index?: boolean;
};

export function pageMetadata({ path, title, description, index = true }: Page): Metadata {
  const url = `${SITE_URL}${path}`;
  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: { ...SHARED_OPEN_GRAPH, title, description, url },
    twitter: { card: "summary_large_image", title, description, images: [PREVIEW_IMAGE] },
    ...(index ? {} : { robots: { index: false, follow: true } }),
  };
}

/** Structured data for a page's place in the site. Takes [name, path] pairs. */
export function breadcrumbs(trail: [string, string][]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: trail.map(([name, path], index) => ({
      "@type": "ListItem",
      position: index + 1,
      name,
      item: `${SITE_URL}${path}`,
    })),
  };
}
