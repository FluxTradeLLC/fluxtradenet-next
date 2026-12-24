import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { BacktestContent } from "@/components/backtests/BacktestContent";
import {
  BACKTEST_SLUGS,
  slugToDisplayName,
} from "@/lib/backtests";
import { isHiddenBacktestSlug } from "@/lib/strategies";
import { SHARED_OPEN_GRAPH, SITE_URL } from "@/lib/seo";

type PageProps = {
  params: Promise<{ slug: string }>;
};

export function generateStaticParams() {
  return Object.keys(BACKTEST_SLUGS)
    .filter((slug) => !isHiddenBacktestSlug(slug))
    .map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const file = BACKTEST_SLUGS[slug];

  if (!file || isHiddenBacktestSlug(slug)) {
    return { title: "Backtest Not Found" };
  }

  const displayName = slugToDisplayName(slug);

  return {
    title: `${displayName} — Backtest Results`,
    description: `View full backtest results for the ${displayName} strategy. Download CSV trade data and analyze performance.`,
    alternates: { canonical: `${SITE_URL}/backtests/${slug}` },
    openGraph: {
      ...SHARED_OPEN_GRAPH,
      title: `${displayName} Backtest Results — FluxTrade`,
      description: `Full backtest trade log for ${displayName}.`,
      url: `${SITE_URL}/backtests/${slug}`,
    },
  };
}

export default async function BacktestPage({ params }: PageProps) {
  const { slug } = await params;
  const file = BACKTEST_SLUGS[slug];

  if (!file || isHiddenBacktestSlug(slug)) {
    notFound();
  }

  return (
    <>
      <Header />
      <main>
        <BacktestContent file={file} displayName={slugToDisplayName(slug)} />
      </main>
      <Footer />
    </>
  );
}
