import type { Metadata } from "next";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { PoliciesContent } from "@/components/legal/PoliciesContent";
import { SHARED_OPEN_GRAPH, SITE_URL } from "@/lib/seo";

export const metadata: Metadata = {
  title: "Refund & Cancellation Policies — FluxTrade",
  description:
    "FluxTrade refund and cancellation policies for trading software subscriptions.",
  alternates: { canonical: `${SITE_URL}/policies` },
  openGraph: {
    ...SHARED_OPEN_GRAPH,
    title: "FluxTrade Refund & Cancellation Policies",
    url: `${SITE_URL}/policies`,
  },
};

export default function PoliciesPage() {
  return (
    <>
      <Header />
      <main>
        <PoliciesContent />
      </main>
      <Footer />
    </>
  );
}
