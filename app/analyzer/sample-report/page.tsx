import Link from "next/link";
import { AnalyzerNav, DISCLAIMER, JsonLd } from "@/components/analyzer/InfoPage";
import { SampleReport } from "@/components/analyzer/SampleReport";
import { Footer } from "@/components/Footer";
import { Header } from "@/components/Header";
import { MIN_DAYS } from "@/lib/analyzer/odds";
import { loadSampleReport } from "@/lib/analyzer/sample-report";
import { contentLinkClass } from "@/lib/content-ui";
import { breadcrumbs, pageMetadata } from "@/lib/seo";

const page = {
  path: "/analyzer/sample-report",
  title: "Sample Prop Firm Trade Report | FluxTrade",
  description:
    "See a complete Trade Analyzer report made from a real four-day evaluation: the deciding trade, drawdown floor, consistency and 40+ statistics. Free PDF.",
};
export const metadata = pageMetadata(page);

/** Made from this page by `npm run sample-pdf`. */
const PDF = "/analyzer-demo/sample-report.pdf";

export default function SampleReportPage() {
  return (
    <>
      <JsonLd
        data={breadcrumbs([
          ["Trade Analyzer", "/analyzer"],
          ["Sample report", page.path],
        ])}
      />
      <div className="print:hidden">
        <Header />
      </div>
      <main className="mx-auto w-full max-w-5xl px-4 pt-28 pb-16 sm:px-6 sm:pt-32 sm:pb-24 print:max-w-none print:p-0">
        <div className="space-y-6" data-report>
          <div>
            <h1 className="text-3xl font-bold tracking-tight text-white sm:text-4xl">Sample full report</h1>
            <p className="mt-3 max-w-prose text-muted">
              These are real trades from a $50,000 evaluation that passed between May 5 and May 8, 2026, with a $3,000
              target and a $2,000 trailing drawdown. The account names are changed. It&apos;s one trader&apos;s result,
              not a typical one.
            </p>
            <p className="mt-3 max-w-prose text-muted">
              A copier placed the trades, so their export had no highs and lows. The analyzer estimated them, and one
              missing trade, from the account that was copied. An export with its own highs and lows doesn&apos;t need this.
            </p>
            <div className="mt-6 flex flex-wrap gap-3 print:hidden">
              <a href={PDF} download className="btn-primary px-6 py-3 text-sm">
                Download the PDF
              </a>
              <Link href="/analyzer" className="btn-secondary px-6 py-3 text-sm">
                Check your trades free
              </Link>
            </div>
          </div>
          <SampleReport {...loadSampleReport()} />
        </div>
        <div className="mt-12 border-t border-border pt-6 print:hidden">
          <p className="mb-5 max-w-prose text-muted">
            With {MIN_DAYS} or more trading days, a report also has simulated pass odds and what-if tests. This one covers
            four.{" "}
            <Link href="/analyzer/pricing" className={contentLinkClass}>
              See what a report includes
            </Link>
            .
          </p>
          <p className="mb-5 text-sm text-muted">{DISCLAIMER}</p>
          <AnalyzerNav />
        </div>
      </main>
      <div className="print:hidden">
        <Footer />
      </div>
    </>
  );
}
