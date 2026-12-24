import type { Metadata } from "next";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { PaymentSuccessContent } from "@/components/payment/PaymentSuccessContent";
import { SHARED_OPEN_GRAPH, SITE_URL } from "@/lib/seo";

export const metadata: Metadata = {
  title: "Payment Successful — FluxTrade",
  description:
    "Your FluxTrade subscription is active. Submit your account details to get set up with NinjaTrader access.",
  openGraph: {
    ...SHARED_OPEN_GRAPH,
    title: "Payment Successful — FluxTrade",
    description:
      "Your FluxTrade subscription is active. Complete onboarding to get started.",
    url: `${SITE_URL}/payment/success`,
  },
};

export default function PaymentSuccessPage() {
  return (
    <>
      <Header />
      <main>
        <PaymentSuccessContent />
      </main>
      <Footer />
    </>
  );
}
