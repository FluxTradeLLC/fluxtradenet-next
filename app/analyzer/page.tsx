import Link from "next/link";
import { AnalyzerTool } from "@/components/analyzer/AnalyzerTool";
import { AnalyzerNav, DISCLAIMER, JsonLd, Section } from "@/components/analyzer/InfoPage";
import { Footer } from "@/components/Footer";
import { Header } from "@/components/Header";
import { checkedOn, groupByFirm } from "@/lib/analyzer/firms";
import { formatWholeMoney, plural } from "@/lib/analyzer/format";
import { loadSiteRules } from "@/lib/analyzer/load-rules";
import { REPORT_PRICE } from "@/lib/analyzer/report-offer";
import { contentLinkClass } from "@/lib/content-ui";
import { pageMetadata, SITE_URL } from "@/lib/seo";

const page = {
  path: "/analyzer",
  title: "Prop Firm Trade Analyzer for NinjaTrader 8 | FluxTrade",
  description:
    "Upload a NinjaTrader 8 trade export and see whether those trades would have passed a prop firm evaluation. Free, with no account, and nothing is uploaded unless you buy a report.",
};
export const metadata = pageMetadata(page);

export default function AnalyzerPage() {
  const rules = loadSiteRules();
  const firms = groupByFirm(rules);

  return (
    <>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "WebApplication",
          name: "FluxTrade Prop Firm Trade Analyzer",
          url: `${SITE_URL}${page.path}`,
          description: page.description,
          applicationCategory: "FinanceApplication",
          operatingSystem: "Any",
          browserRequirements: "Requires JavaScript",
          offers: [
            { "@type": "Offer", name: "Free result", price: 0, priceCurrency: "USD" },
            { "@type": "Offer", name: "Full report", price: REPORT_PRICE, priceCurrency: "USD" },
          ],
        }}
      />
      <div className="print:hidden">
        <Header />
      </div>
      <main className="print:max-w-none print:p-0 mx-auto w-full max-w-5xl px-4 pt-28 pb-16 sm:px-6 sm:pt-32 sm:pb-24">
        <div className="mx-auto max-w-2xl text-center print:hidden">
          <h1 className="text-3xl font-bold tracking-tight text-white sm:text-4xl">
            Would your trades have passed a prop firm evaluation?
          </h1>
          <p className="mt-3 text-muted">
            Check a NinjaTrader 8 export against the rules of {firms.length} futures prop firms. Free, and no account needed.
          </p>
          <p className="mt-2 text-sm text-muted">
            Already bought a report?{" "}
            <Link href="/analyzer/reports" className={contentLinkClass}>
              Open your reports
            </Link>
          </p>
        </div>
        <div className="mt-8 print:mt-0">
          <AnalyzerTool rules={rules} />
        </div>

        <div className="mt-16 print:hidden">
          <Section title="How to export your trades">
            <ol className="ml-4 list-outside list-decimal space-y-2 pl-2">
              <li>In NinjaTrader 8&apos;s Control Center, choose New, then Trade Performance.</li>
              <li>Pick the dates and accounts you want, and generate the report.</li>
              <li>Set Display to Trades.</li>
              <li>Right-click the grid, choose Export, and save it as a CSV file.</li>
            </ol>
            <p>Keep the MAE and MFE columns. They show how far each trade went against you and in your favor.</p>
          </Section>

          <Section title="What you get">
            <p>
              The free result says whether the trades pass or fail, on which day, and which rule was broken. The ${REPORT_PRICE}{" "}
              full report adds the exact trade, step by step, with 40+ statistics, simulated pass odds and what-if tests.{" "}
              <Link href="/analyzer/pricing" className={contentLinkClass}>
                Compare the two
              </Link>{" "}
              or{" "}
              <Link href="/analyzer/sample-report" className={contentLinkClass}>
                see a sample report
              </Link>
              .
            </p>
            <p>
              The analyzer replays your closed trades in order and applies the rules after each one.{" "}
              <Link href="/analyzer/methodology" className={contentLinkClass}>
                See how it works and what it can&apos;t check
              </Link>
              .
            </p>
          </Section>

          <section id="evaluations" className="mt-10 max-w-3xl scroll-mt-24">
            <h2 className="text-xl font-bold text-white sm:text-2xl">Evaluations you can check</h2>
            <div className="mt-4 divide-y divide-border border-y border-border">
              {firms.map(({ name, slug, accounts }) => (
                <details key={slug} className="py-4">
                  <summary className="cursor-pointer font-semibold text-white">
                    {name}
                    <span className="ml-2 font-normal text-muted">{plural(accounts.length, "account type")}</span>
                  </summary>
                  <p className="mt-3">
                    <Link href={`/analyzer/rules/${slug}`} className={contentLinkClass}>
                      Compare every {name} account
                    </Link>
                  </p>
                  <ul className="mt-3 space-y-3">
                    {accounts.map((candidate) => (
                      <li key={candidate.id}>
                        <Link href={`/analyzer/rules/${candidate.id}`} className={contentLinkClass}>
                          {candidate.accountName}
                        </Link>
                        <p className="mt-1 text-sm text-muted">
                          {formatWholeMoney(candidate.profitTarget)} target,{" "}
                          {formatWholeMoney(candidate.drawdown.amount)} maximum drawdown
                          {candidate.status === "draft" ? ". Unverified draft, only shown in development." : ""}
                        </p>
                      </li>
                    ))}
                  </ul>
                </details>
              ))}
            </div>
            <p className="mt-4 text-sm text-muted">
              Rules last checked {checkedOn(rules)}. Each account&apos;s page says where its rules came from.
            </p>
          </section>

          <Section title="Your trades stay private">
            <p>
              Your browser does all the work for the free result, and your trades aren&apos;t sent anywhere. If you buy a
              full report, we save it so you can open it again. Stripe never sees your trades.{" "}
              <Link href="/analyzer/privacy" className={contentLinkClass}>
                Read what is stored and where
              </Link>
              .
            </p>
          </Section>

          <div className="mt-12 border-t border-border pt-6">
            <p className="mb-5 text-sm text-muted">{DISCLAIMER}</p>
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
