import type { Metadata } from "next";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { DisclaimersContent } from "@/components/legal/DisclaimersContent";
import { SHARED_OPEN_GRAPH, SITE_URL } from "@/lib/seo";

export const metadata: Metadata = {
  title: "Disclaimers — FluxTrade",
  description:
    "Important trading disclaimers, testimonial disclosures, and live stream disclosures for FluxTrade.",
  alternates: { canonical: `${SITE_URL}/disclaimers` },
  openGraph: {
    ...SHARED_OPEN_GRAPH,
    title: "FluxTrade Disclaimers",
    url: `${SITE_URL}/disclaimers`,
  },
};

export default function DisclaimersPage() {
  return (
    <>
      <Header />
      <main>
        <DisclaimersContent />
      </main>
      <Footer />
    </>
  );
}
