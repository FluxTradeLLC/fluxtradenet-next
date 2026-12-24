import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { FirmRules } from "@/components/analyzer/FirmRules";
import { InfoPage, Section } from "@/components/analyzer/InfoPage";
import { Notice } from "@/components/analyzer/ui";
import { bestDayLimit, describeRules, DRAWDOWN_NAMES, ruleExamples } from "@/lib/analyzer/describe-rules";
import { checkedOn, firmSlug, fitTitle, groupByFirm, shortName } from "@/lib/analyzer/firms";
import { formatLongDay, formatWholeMoney, plural } from "@/lib/analyzer/format";
import { loadSiteRules } from "@/lib/analyzer/load-rules";
import type { AccountRules } from "@/lib/analyzer/rules";
import { similarAccounts } from "@/lib/analyzer/similar-accounts";
import { contentLinkClass } from "@/lib/content-ui";
import { pageMetadata } from "@/lib/seo";

type PageProps = { params: Promise<{ id: string }> };

/** Each account and each firm has a page. Anything else is a 404. */
export const dynamicParams = false;
export const generateStaticParams = () => [
  ...loadSiteRules().map(({ id }) => ({ id })),
  ...groupByFirm(loadSiteRules()).map(({ slug }) => ({ id: slug })),
];

const findRules = (id: string) => loadSiteRules().find((rules) => rules.id === id);
const findFirm = (slug: string) => groupByFirm(loadSiteRules()).find((firm) => firm.slug === slug);
const pathOf = (rules: AccountRules) => `/analyzer/rules/${rules.id}`;
const nameOf = (rules: AccountRules) => `${rules.firm} ${rules.accountName}`;
const summaryOf = (rules: AccountRules) =>
  `${formatWholeMoney(rules.profitTarget)} profit target and ${formatWholeMoney(rules.drawdown.amount)} maximum drawdown`;
/** Everything that sets the account apart from the firm's others, in a sentence or two. */
const introOf = ({ startingBalance, profitTarget, drawdown, dailyLossLimit, consistency }: AccountRules) =>
  `A ${formatWholeMoney(startingBalance)} evaluation with a ${formatWholeMoney(profitTarget)} profit target and a ${drawdown.type === "static" ? "fixed " : ""}${formatWholeMoney(drawdown.amount)} maximum drawdown${drawdown.type === "static" ? "" : ` ${DRAWDOWN_NAMES[drawdown.type]}`}. ` +
  `It has ${dailyLossLimit ? `a ${formatWholeMoney(dailyLossLimit.amount)} daily loss limit` : "no daily loss limit"}, and ${consistency ? `your best day has to be ${bestDayLimit(consistency)} of your total profit` : "no consistency rule"}.`;

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { id } = await params;
  const firm = findFirm(id);
  if (firm) {
    return pageMetadata({
      path: `/analyzer/rules/${firm.slug}`,
      title: fitTitle(`${firm.name} Evaluation Rules Compared`, [" | FluxTrade"]),
      description: `Compare ${plural(firm.accounts.length, `${firm.name} account`)}: profit targets, drawdown, daily loss limits and consistency rules. Checked ${checkedOn(firm.accounts)}.`,
      index: firm.accounts.some(({ status }) => status === "public"),
    });
  }
  const rules = findRules(id);
  if (!rules) return {};
  return pageMetadata({
    path: pathOf(rules),
    title: fitTitle(`${shortName(rules)} Rules`, [": Target & Drawdown", " | FluxTrade"]),
    description: `${shortName(rules)} rules: ${summaryOf(rules)}. Check your NinjaTrader trades for free.`,
    // Unfinished rules aren't something to find in a search.
    index: rules.status === "public",
  });
}

export default async function RulesPage({ params }: PageProps) {
  const { id } = await params;
  const firm = findFirm(id);
  if (firm) return <FirmRules firm={firm} />;
  const rules = findRules(id);
  if (!rules) notFound();
  const similar = similarAccounts(rules, loadSiteRules());
  const firmPath = `/analyzer/rules/${firmSlug(rules.firm)}`;

  return (
    <InfoPage
      path={pathOf(rules)}
      crumb={nameOf(rules)}
      parent={[`${rules.firm} rules`, firmPath]}
      toolHref={`/analyzer?rules=${rules.id}`}
      title={`${nameOf(rules)} rules`}
      description={`${introOf(rules)}${rules.lastVerified ? ` Rules last checked ${checkedOn([rules])}.` : ""}`}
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

      <Section title={similar.length ? "How it compares" : `Other ${rules.firm} accounts`}>
        {similar.length ? (
          <>
            <p>
              The closest {rules.firm} accounts of the same size, and what {rules.accountName} does differently.
            </p>
            <ul className="space-y-4">
              {similar.map(({ rules: other, differences }) => (
                <li key={other.id}>
                  <Link href={`/analyzer/rules/${other.id}`} className={contentLinkClass}>
                    {other.accountName}
                  </Link>
                  {differences.length ? (
                    <ul className="mt-1 ml-4 list-outside list-disc space-y-1 pl-2">
                      {differences.map(({ name, here, there }) => (
                        <li key={name}>
                          {name}: <span className="text-white">{here}</span> (there: {there})
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="mt-1">The evaluation rules we check are the same.</p>
                  )}
                </li>
              ))}
            </ul>
          </>
        ) : null}
        <p>
          <Link href={firmPath} className={contentLinkClass}>
            Compare every {rules.firm} account
          </Link>
        </p>
      </Section>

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
            on {formatLongDay(rules.lastVerified)}
            {rules.sourceReadBy === "excerpts" ? ", but haven't read that page in full." : "."}
            {rules.effectiveDate ? ` They apply from ${formatLongDay(rules.effectiveDate)}.` : ""} Firms change their rules,
            so check that page before you rely on this one.
          </p>
          <p>Any rule the firm has that isn&apos;t listed here isn&apos;t checked.</p>
        </Section>
      ) : null}
    </InfoPage>
  );
}
