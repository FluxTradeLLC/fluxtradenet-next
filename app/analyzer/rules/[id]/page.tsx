import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { InfoPage, Section } from "@/components/analyzer/InfoPage";
import { Notice } from "@/components/analyzer/ui";
import { describeRules, ruleExamples } from "@/lib/analyzer/describe-rules";
import { formatWholeMoney } from "@/lib/analyzer/format";
import { loadSiteRules } from "@/lib/analyzer/load-rules";
import type { AccountRules } from "@/lib/analyzer/rules";
import { contentLinkClass } from "@/lib/content-ui";
import { pageMetadata } from "@/lib/seo";

type PageProps = { params: Promise<{ id: string }> };

/** Only the accounts below have a page. Anything else is a 404. */
export const dynamicParams = false;
export const generateStaticParams = () => loadSiteRules().map(({ id }) => ({ id }));

const findRules = (id: string) => loadSiteRules().find((rules) => rules.id === id);
const pathOf = (rules: AccountRules) => `/analyzer/rules/${rules.id}`;
const nameOf = (rules: AccountRules) => `${rules.firm} ${rules.accountName}`;
const summaryOf = (rules: AccountRules) =>
  `${formatWholeMoney(rules.profitTarget)} profit target and ${formatWholeMoney(rules.drawdown.amount)} maximum drawdown`;
const longDate = (day: string) =>
  new Date(day).toLocaleDateString("en-US", { timeZone: "UTC", dateStyle: "long" });

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const rules = findRules((await params).id);
  if (!rules) return {};
  return pageMetadata({
    path: pathOf(rules),
    title: `${nameOf(rules)} Rules Explained | FluxTrade`,
    description: `${nameOf(rules)}: ${summaryOf(rules)}, with worked examples. Check a NinjaTrader 8 export against these rules for free.`,
    // Unfinished rules aren't something to find in a search.
    index: rules.status === "public",
  });
}

export default async function RulesPage({ params }: PageProps) {
  const rules = findRules((await params).id);
  if (!rules) notFound();

  return (
    <InfoPage
      path={pathOf(rules)}
      crumb={nameOf(rules)}
      toolHref={`/analyzer?rules=${rules.id}`}
      title={`${nameOf(rules)} rules`}
      description={`A ${formatWholeMoney(rules.startingBalance)} evaluation with a ${summaryOf(rules)}.`}
    >
      {rules.status !== "public" ? (
        <div className="mt-8 max-w-3xl">
          <Notice tone="warning">Unverified draft, only shown in development.</Notice>
        </div>
      ) : null}

      <section className="mt-10">
        <h2 className="text-xl font-bold text-white sm:text-2xl">The rules we check</h2>
        <dl className="mt-4 divide-y divide-border border-y border-border">
          {describeRules(rules).map(({ name, value, detail }) => (
            <div key={name} className="grid gap-1 py-4 sm:grid-cols-[12rem_1fr] sm:gap-6">
              <dt className="text-muted">{name}</dt>
              <dd>
                <span className="font-semibold text-white">{value}</span>
                <span className="mt-1 block text-sm text-muted">{detail}</span>
              </dd>
            </div>
          ))}
        </dl>
      </section>

      {ruleExamples(rules).map(({ title, text }) => (
        <Section key={title} title={title}>
          <p>{text}</p>
        </Section>
      ))}

      <Section title="Would your trades have passed?">
        <p>
          <Link href={`/analyzer?rules=${rules.id}`} className={contentLinkClass}>
            Check an export against these rules
          </Link>
          . The result is free, and your trades stay in your browser unless you buy a report.
        </p>
      </Section>

      {rules.sourceUrl && rules.lastVerified ? (
        <Section title="Where these rules come from">
          <p>
            {rules.sourceReadBy === "excerpts" ? "We checked them against excerpts of " : "We read them on "}
            <a href={rules.sourceUrl} className={contentLinkClass} target="_blank" rel="noopener noreferrer">
              the firm&apos;s own rules page
            </a>{" "}
            on {longDate(rules.lastVerified)}
            {rules.sourceReadBy === "excerpts" ? ", but haven't read that page in full." : "."}
            {rules.effectiveDate ? ` They apply from ${longDate(rules.effectiveDate)}.` : ""} Firms change their rules,
            so check that page before you rely on this one.
          </p>
          <p>Any rule the firm has that isn&apos;t listed here isn&apos;t checked.</p>
        </Section>
      ) : null}
    </InfoPage>
  );
}
