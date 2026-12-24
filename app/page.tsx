import type { Metadata } from "next";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { Hero } from "@/components/home/Hero";
import { Features } from "@/components/home/Features";
import { Indicators } from "@/components/home/Indicators";
import { Strategies } from "@/components/home/Strategies";
import { CTA } from "@/components/home/CTA";
import { RecommendedResources } from "@/components/home/RecommendedResources";
import { SITE_URL } from "@/lib/seo";

export const metadata: Metadata = {
  alternates: { canonical: SITE_URL },
};

export default function Home() {
  return (
    <>
      <Header />
      <main>
        <Hero />
        <Features />
        <Strategies />
        <Indicators />
        <CTA />
        <RecommendedResources />
      </main>
      <Footer />
    </>
  );
}
