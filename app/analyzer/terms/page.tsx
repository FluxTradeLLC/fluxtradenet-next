import Link from "next/link";
import { CONTACT_EMAIL, InfoPage, Section } from "@/components/analyzer/InfoPage";
import { REPORT_PRICE } from "@/lib/analyzer/report-offer";
import { contentLinkClass } from "@/lib/content-ui";
import { pageMetadata } from "@/lib/seo";

const page = {
  path: "/analyzer/terms",
  title: "Trade Analyzer Terms of Use | FluxTrade",
  description: `The terms for using the free Trade Analyzer and buying the $${REPORT_PRICE} full report: what you get, how it's delivered, and what it doesn't promise.`,
};
export const metadata = pageMetadata(page);

export default function AnalyzerTermsPage() {
  return (
    <InfoPage
      path={page.path}
      crumb="Terms"
      title="Analyzer terms"
      description="These terms cover the Trade Analyzer. FluxTrade's general terms apply too."
    >
      <Section title="What the analyzer does">
        <p>
          It estimates how trades you upload would have fared under a set of evaluation rules. It&apos;s a calculation about
          the past. It doesn&apos;t place trades, contact any firm, or change the status of any account.
        </p>
      </Section>
      <Section title="The full report">
        <p>
          The full report costs ${REPORT_PRICE}. It&apos;s a single payment that doesn&apos;t
          renew. It covers one account&apos;s uploaded trades, for your own use.
        </p>
        <p>
          The report opens in your browser once Stripe confirms the payment. We then save it, so you can{" "}
          <Link href="/analyzer/reports" className={contentLinkClass}>
            open it again
          </Link>{" "}
          with the email address you paid with or an account. Very large exports can&apos;t be saved online, and the page
          tells you if yours wasn&apos;t. Keep the PDF and your export too, because we can&apos;t promise that saved
          reports will always be available.
        </p>
        <p>
          Some sections depend on your trades. Pass odds and what-if tests need at least 20 trading days, and some checks
          need MAE and MFE in your export. Check that your export has them before you buy.
        </p>
      </Section>
      <Section title="Refunds">
        <p>
          Full report payments are not refundable, except where the law requires it. The free result lets you check that
          the analyzer reads your export before you pay.
        </p>
        <p>
          If you paid and the report doesn&apos;t open, email{" "}
          <a href={`mailto:${CONTACT_EMAIL}`} className={contentLinkClass}>
            {CONTACT_EMAIL}
          </a>{" "}
          with your Stripe receipt, and we&apos;ll help you open it.
        </p>
      </Section>
      <Section title="No promised results">
        <p>
          Results are estimates, and rules can be out of date. We don&apos;t promise that you will pass an evaluation, be
          funded, be paid or make money. A firm&apos;s own records and decisions are what count. Read the{" "}
          <Link href="/analyzer/disclaimer" className={contentLinkClass}>
            disclaimer
          </Link>{" "}
          before you rely on a result.
        </p>
      </Section>
      <Section title="Your files">
        <p>
          Only upload trades you have the right to use. For a free result they stay in your browser. If you buy a report,
          we save them, as the{" "}
          <Link href="/analyzer/privacy" className={contentLinkClass}>
            privacy page
          </Link>{" "}
          explains.
        </p>
      </Section>
      <Section title="General terms">
        <p>
          FluxTrade&apos;s{" "}
          <Link href="/terms" className={contentLinkClass}>
            Terms and Conditions
          </Link>{" "}
          also apply. Where they differ about the analyzer, this page takes priority.
        </p>
      </Section>
      <p className="mt-10 text-sm text-muted">Last updated December 24, 2026.</p>
    </InfoPage>
  );
}
