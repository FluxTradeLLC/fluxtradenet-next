import type { Metadata } from "next";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { TermsContent } from "@/components/legal/TermsContent";
import { SHARED_OPEN_GRAPH, SITE_URL } from "@/lib/seo";

export const metadata: Metadata = {
  title: "Terms & Conditions — FluxTrade",
  description:
    "Read the FluxTrade terms and conditions covering subscriptions, refunds, cancellations, and service usage.",
  alternates: { canonical: `${SITE_URL}/terms` },
  openGraph: {
    ...SHARED_OPEN_GRAPH,
    title: "FluxTrade Terms & Conditions",
    url: `${SITE_URL}/terms`,
  },
};

export default function TermsPage() {
  return (
    <>
      <Header />
      <main>
        <TermsContent />
      </main>
      <Footer />
    </>
  );
}
