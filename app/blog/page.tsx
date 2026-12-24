import type { Metadata } from "next";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { BlogContent } from "@/components/blog/BlogContent";
import { SHARED_OPEN_GRAPH, SITE_URL } from "@/lib/seo";

export const metadata: Metadata = {
  title: "Futures Day Trading & Prop Firm Blog | FluxTrade",
  description:
    "Guides to day trading Nasdaq futures: opening range, Renko and VWAP setups, position sizing, reading backtests, and prop firm rules.",
  keywords: [
    "trading blog",
    "futures day trading",
    "prop firm trading",
    "trading education",
    "backtested strategies",
  ],
  alternates: { canonical: `${SITE_URL}/blog` },
  openGraph: {
    ...SHARED_OPEN_GRAPH,
    title: "FluxTrade Futures Day Trading & Prop Firm Blog",
    description:
      "Strategy, indicator and position sizing guides for futures day traders, and how prop firm rules work.",
    url: `${SITE_URL}/blog`,
  },
};

export default function BlogPage() {
  return (
    <>
      <Header />
      <main>
        <BlogContent />
      </main>
      <Footer />
    </>
  );
}
