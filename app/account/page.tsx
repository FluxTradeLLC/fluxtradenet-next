import type { Metadata } from "next";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { AccountContent } from "@/components/auth/AccountContent";
import { SHARED_OPEN_GRAPH, SITE_URL } from "@/lib/seo";

export const metadata: Metadata = {
  title: "Account — FluxTrade",
  description:
    "Manage your FluxTrade account, subscription settings, and sign in or sign up.",
  openGraph: {
    ...SHARED_OPEN_GRAPH,
    title: "Account — FluxTrade",
    description: "Manage your FluxTrade account and subscription.",
    url: `${SITE_URL}/account`,
  },
};

export default function AccountPage() {
  return (
    <>
      <Header />
      <main>
        <AccountContent />
      </main>
      <Footer />
    </>
  );
}
