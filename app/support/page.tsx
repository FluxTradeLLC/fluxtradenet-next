import type { Metadata } from "next";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { SupportContent } from "@/components/support/SupportContent";
import { SHARED_OPEN_GRAPH, SITE_URL } from "@/lib/seo";

export const metadata: Metadata = {
  title: "Support — FluxTrade",
  description:
    "Contact FluxTrade support for help with subscriptions, billing, technical issues, and account questions.",
  alternates: { canonical: `${SITE_URL}/support` },
  openGraph: {
    ...SHARED_OPEN_GRAPH,
    title: "FluxTrade Support",
    description: "Get help with your FluxTrade account and subscriptions.",
    url: `${SITE_URL}/support`,
  },
};

export default function SupportPage() {
  return (
    <>
      <Header />
      <main>
        <SupportContent />
      </main>
      <Footer />
    </>
  );
}
