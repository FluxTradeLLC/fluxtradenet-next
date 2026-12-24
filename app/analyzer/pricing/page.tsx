import Link from "next/link";
import { CONTACT_EMAIL, InfoPage, Section } from "@/components/analyzer/InfoPage";
import { cardClass } from "@/components/analyzer/ui";
import { INCLUDED, REPORT_PRICE } from "@/lib/analyzer/report-offer";
import { contentLinkClass } from "@/lib/content-ui";
import { pageMetadata } from "@/lib/seo";

const page = {
  path: "/analyzer/pricing",
  title: `Trade Analyzer Pricing: Free Result, $${REPORT_PRICE} Full Report | FluxTrade`,
  description: `See for free whether your trades would have passed an evaluation. The full report is $${REPORT_PRICE} once, with no subscription and no account.`,
};
export const metadata = pageMetadata(page);

const FREE = [
  ["The verdict", "Whether the trades pass, fail, or need more before either."],
  ["When and why", "The date it was decided, and the rule that was broken."],
  ["Balance chart", "Your balance through the evaluation."],
];

function Plan({ name, price, note, items }: { name: string; price: string; note: string; items: string[][] }) {
  return (
    <section className={cardClass}>
      <h2 className="text-xl font-bold text-white">{name}</h2>
      <p className="mt-2 text-3xl font-bold text-white">{price}</p>
      <p className="mt-1 text-sm text-muted">{note}</p>
      <ul className="mt-6 space-y-4">
        {items.map(([title, description]) => (
          <li key={title}>
            <p className="font-medium text-white">{title}</p>
            <p className="text-sm text-muted">{description}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}

export default function AnalyzerPricingPage() {
  return (
    <InfoPage
      path={page.path}
      crumb="Pricing"
      title="Analyzer pricing"
      description="The result is free. Pay once if you want the detail behind it."
    >
      <div className="mt-8 grid gap-6 md:grid-cols-2">
        <Plan name="Free result" price="$0" note="No account needed." items={FREE} />
        <Plan
          name="Full report"
          price={`$${REPORT_PRICE}`}
          note="One payment for one account's uploaded trades. No refunds."
          items={[["Everything in the free result", "Plus the sections below."], ...INCLUDED]}
        />
      </div>

      <p className="mt-6">
        <Link href="/analyzer/sample-report" className={contentLinkClass}>
          See a sample full report
        </Link>
      </p>

      <Section title="What one payment covers">
        <p>
          One payment covers the account and trades you upload for that report. You can change its settings and
          compare it under other rules without paying again. A different account or a new set of trades is a new report.
        </p>
        <p>It isn&apos;t a subscription, and it&apos;s separate from FluxTrade&apos;s strategy plans.</p>
      </Section>
      <Section title="Where your report is kept">
        <p>
          We save it for you after you pay.{" "}
          <Link href="/analyzer/reports" className={contentLinkClass}>
            Open it on any device
          </Link>{" "}
          with a link sent to the email address you paid with, or by signing in. You can also email a report to any address, and delete it at any time. Exports
          too big to save online stay in the browser you used, and the page tells you if that happens.
        </p>
      </Section>
      <Section title="Refunds and payment questions">
        <p>
          Full report payments are not refundable, except where the law requires it. If you paid and the report
          doesn&apos;t open, email{" "}
          <a href={`mailto:${CONTACT_EMAIL}`} className={contentLinkClass}>
            {CONTACT_EMAIL}
          </a>{" "}
          with your Stripe receipt, and we&apos;ll help you open it. See also the{" "}
          <Link href="/analyzer/terms" className={contentLinkClass}>
            analyzer terms
          </Link>
          .
        </p>
      </Section>
    </InfoPage>
  );
}
