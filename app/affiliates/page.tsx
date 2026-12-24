import type { Metadata } from "next";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { AffiliatesContent } from "@/components/affiliates/AffiliatesContent";
import { SHARED_OPEN_GRAPH, SITE_URL } from "@/lib/seo";

export const metadata: Metadata = {
  title: "Affiliate Program — FluxTrade",
  description:
    "Join the FluxTrade affiliate program. Earn commission promoting trading software subscriptions and automated strategies.",
  alternates: { canonical: `${SITE_URL}/affiliates` },
  openGraph: {
    ...SHARED_OPEN_GRAPH,
    title: "FluxTrade Affiliate Program",
    description: "Earn commission promoting FluxTrade trading software.",
    url: `${SITE_URL}/affiliates`,
  },
};

export default function AffiliatesPage() {
  return (
    <>
      <Header />
      <main>
        <AffiliatesContent />
      </main>
      <Footer />
    </>
  );
}
