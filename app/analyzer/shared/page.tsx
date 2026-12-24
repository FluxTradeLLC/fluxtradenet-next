import { AnalyzerNav, DISCLAIMER } from "@/components/analyzer/InfoPage";
import { SharedReport } from "@/components/analyzer/SharedReport";
import { Footer } from "@/components/Footer";
import { Header } from "@/components/Header";
import { loadSiteRules } from "@/lib/analyzer/load-rules";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  path: "/analyzer/shared",
  title: "Trade Report | FluxTrade",
  description: "A Trade Analyzer report opened from an emailed link.",
  // Personal, so there is nothing here for a search to find.
  index: false,
});

export default function SharedReportPage() {
  return (
    <>
      <div className="print:hidden">
        <Header />
      </div>
      <main className="mx-auto w-full max-w-5xl px-4 pt-28 pb-16 sm:px-6 sm:pt-32 sm:pb-24 print:max-w-none print:p-0">
        <div className="space-y-6" data-report>
          <h1 className="text-3xl font-bold text-white sm:text-4xl">Prop firm trade report</h1>
          <SharedReport rules={loadSiteRules()} />
        </div>
        <div className="mt-10">
          <p className="mb-5 text-sm text-muted">{DISCLAIMER}</p>
          <div className="print:hidden">
            <AnalyzerNav />
          </div>
        </div>
      </main>
      <div className="print:hidden">
        <Footer />
      </div>
    </>
  );
}
