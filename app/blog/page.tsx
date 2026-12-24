import type { Metadata } from "next";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { BlogContent } from "@/components/blog/BlogContent";
import { SHARED_OPEN_GRAPH, SITE_URL } from "@/lib/seo";

export const metadata: Metadata = {
  title: "Prop Firm Trading Blog | FluxTrade",
  description:
    "How prop firm evaluations work: trailing drawdowns, daily loss limits, and why traders fail them.",
  keywords: [
    "trading blog",
    "trading strategies",
    "prop firm trading",
    "trading education",
    "backtested strategies",
  ],
  alternates: { canonical: `${SITE_URL}/blog` },
  openGraph: {
    ...SHARED_OPEN_GRAPH,
    title: "FluxTrade Prop Firm Trading Blog",
    description:
      "How prop firm evaluations work, and why traders fail them.",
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
