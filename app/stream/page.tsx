import type { Metadata } from "next";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { StreamingContent } from "@/components/stream/StreamingContent";
import { SHARED_OPEN_GRAPH, SITE_URL } from "@/lib/seo";

export const metadata: Metadata = {
  title: "Live Stream — FluxTrade",
  description:
    "Watch the FluxTrade live stream on Twitch. Follow along with real-time trading content and join our community.",
  alternates: { canonical: `${SITE_URL}/stream` },
  openGraph: {
    ...SHARED_OPEN_GRAPH,
    title: "FluxTrade Live Stream",
    description: "Watch the FluxTrade live stream on Twitch.",
    url: `${SITE_URL}/stream`,
  },
};

export default function StreamPage() {
  return (
    <>
      <Header />
      <main>
        <StreamingContent />
      </main>
      <Footer />
    </>
  );
}
