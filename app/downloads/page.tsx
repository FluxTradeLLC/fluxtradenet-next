import type { Metadata } from "next";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { DownloadsContent } from "@/components/downloads/DownloadsContent";
import { SHARED_OPEN_GRAPH, SITE_URL } from "@/lib/seo";

export const metadata: Metadata = {
  title: "Downloads — FluxTrade",
  description:
    "Download FluxTrade automated strategy packages, chart templates, and the free NinjaTrader indicators pack.",
  alternates: { canonical: `${SITE_URL}/downloads` },
  openGraph: {
    ...SHARED_OPEN_GRAPH,
    title: "FluxTrade Downloads",
    description:
      "Strategy zips, chart templates, and free professional indicators for NinjaTrader.",
    url: `${SITE_URL}/downloads`,
  },
};

export default function DownloadsPage() {
  return (
    <>
      <Header />
      <main>
        <DownloadsContent />
      </main>
      <Footer />
    </>
  );
}
