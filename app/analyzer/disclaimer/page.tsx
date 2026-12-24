import Link from "next/link";
import { InfoPage, Section } from "@/components/analyzer/InfoPage";
import { contentLinkClass } from "@/lib/content-ui";
import { pageMetadata } from "@/lib/seo";
import { s } from "@/lib/strings";

const page = {
  path: "/analyzer/disclaimer",
  title: "Trade Analyzer Disclaimer | FluxTrade",
  description:
    "The Trade Analyzer gives estimates, not financial advice, and isn't affiliated with any prop firm. Read its limits before you rely on a result.",
};
export const metadata = pageMetadata(page);

export default function AnalyzerDisclaimerPage() {
  return (
    <InfoPage
      path={page.path}
      crumb="Disclaimer"
      title="Analyzer disclaimer"
      description="Every result is an estimate. Check the current rules with the firm before you act on one."
    >
      <Section title="Estimates, not records">
        <p>
          Results come only from the trades you upload. An export can be incomplete, and it doesn&apos;t show the order in
          which prices were reached during a trade. A firm may measure the same trades differently, and its own figures
          decide whether an account passes.
        </p>
      </Section>
      <Section title="Not financial advice">
        <p>
          The analyzer doesn&apos;t know your finances or goals. Nothing in it is a recommendation to trade, to buy an
          evaluation, or to change how you trade. That includes the what-if tests.
        </p>
      </Section>
      <Section title="Not affiliated with any prop firm">
        <p>
          FluxTrade isn&apos;t affiliated with, endorsed by or sponsored by any firm named in the analyzer. Firm names are
          used only to say whose rules are being checked, and belong to their owners.
        </p>
      </Section>
      <Section title="Rules change">
        <p>
          Each account&apos;s rules page shows where the rules came from and the date we last checked them. Firms can change
          their rules at any time, and may have rules the analyzer doesn&apos;t check.
        </p>
      </Section>
      <Section title="Simulated results">
        <p>
          The replay, the pass odds and the what-if tests are all simulated, and are worked out with the benefit of
          hindsight. Past trades don&apos;t show what future ones will do.
        </p>
      </Section>
      <Section title="Trading risk">
        <p>{s("footer.disclaimer1")}.</p>
        <p>
          See also FluxTrade&apos;s{" "}
          <Link href="/disclaimers" className={contentLinkClass}>
            general disclaimers
          </Link>
          .
        </p>
      </Section>
    </InfoPage>
  );
}
