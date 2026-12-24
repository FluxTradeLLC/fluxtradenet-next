import type { Metadata } from "next";

/** The address the site redirects to, so the one search engines should list. */
export const SITE_URL = "https://www.fluxtrade.net";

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
  const image = { url: `${SITE_URL}/logo.png`, width: 512, height: 512, alt: "FluxTrade" };
  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: { title, description, url, siteName: "FluxTrade", images: [image], locale: "en_US", type: "website" },
    twitter: { card: "summary", title, description, images: [image.url] },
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
