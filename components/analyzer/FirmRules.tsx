import Link from "next/link";
import { InfoPage, Section } from "@/components/analyzer/InfoPage";
import { bestDayLimit, DAILY_BREACH, describeRules, DRAWDOWN_NAMES, ruleExamples } from "@/lib/analyzer/describe-rules";
import { checkedOn, type Firm } from "@/lib/analyzer/firms";
import { formatWholeMoney, plural } from "@/lib/analyzer/format";
import type { AccountRules } from "@/lib/analyzer/rules";
import { contentLinkClass } from "@/lib/content-ui";

const COLUMNS = ["Profit target", "Maximum drawdown", "Daily loss limit", "Consistency", "Minimum trading days", "Maximum contracts"];

function cells(rules: AccountRules): string[] {
  const facts = new Map(describeRules(rules).map(({ name, value }) => [name, value]));
  if (rules.consistency) facts.set("Consistency", `Best day ${bestDayLimit(rules.consistency)}`);
  return COLUMNS.map((name) => facts.get(name)!);
}

const unique = <T,>(values: T[]) => [...new Set(values)];
const all = (count: number, total: number) =>
  count === total ? (total === 1 ? "The account" : `All ${total} accounts`) : `${count} of the ${total} accounts`;
/** The $50K account if there is one, because it is the size most people compare. */
const typical = (accounts: AccountRules[]) =>
  accounts.find(({ startingBalance }) => startingBalance === 50_000_00) ?? accounts[0];
const exampleOf = (rules: AccountRules, title: RegExp) => ruleExamples(rules).find((item) => title.test(item.title))!.text;

export function FirmRules({ firm: { name, slug, accounts } }: { firm: Firm }) {
  const sizes = unique(accounts.map(({ startingBalance }) => startingBalance)).sort((a, b) => a - b);
  const drawdowns = unique(accounts.map(({ drawdown }) => drawdown.type));
  const daily = accounts.filter(({ dailyLossLimit }) => dailyLossLimit);
  const breaches = unique(daily.map(({ dailyLossLimit }) => dailyLossLimit!.onBreach));
  const consistent = accounts.filter(({ consistency }) => consistency);
  const limits = unique(consistent.map(({ consistency }) => bestDayLimit(consistency!)));
  const sources = unique(accounts.flatMap(({ sourceUrl }) => sourceUrl ?? []));
  const excerpts = accounts.some(({ sourceReadBy }) => sourceReadBy === "excerpts");
  const checked = checkedOn(accounts);

  return (
    <InfoPage
      path={`/analyzer/rules/${slug}`}
      crumb={`${name} rules`}
      title={`${name} evaluation rules`}
      description={`Compare ${plural(accounts.length, "account")}, side by side.${checked ? ` Rules last checked ${checked}.` : ""}`}
    >
      <section className="mt-10">
        <h2 className="text-xl font-bold text-white sm:text-2xl">Accounts compared</h2>
        <div
          role="region"
          aria-label={`${name} accounts compared`}
          tabIndex={0}
          className="mt-4 overflow-x-auto border-y border-border"
        >
          <table className="w-full min-w-[960px] text-left text-sm">
            <thead>
              <tr className="text-muted">
                {["Account", ...COLUMNS].map((column) => (
                  <th key={column} scope="col" className="py-3 pr-4 align-bottom font-medium">
                    {column}
                  </th>
                ))}
              </tr>
            </thead>
            {sizes.map((size) => (
              <tbody key={size} className="border-t border-border">
                <tr>
                  <th scope="rowgroup" colSpan={COLUMNS.length + 1} className="pt-5 pb-2 text-base font-bold text-white">
                    {formatWholeMoney(size)} accounts
                  </th>
                </tr>
                {accounts
                  .filter(({ startingBalance }) => startingBalance === size)
                  .map((rules) => (
                    <tr key={rules.id} className="border-t border-border/60 align-top">
                      <th scope="row" className="w-64 py-3 pr-4 font-normal">
                        <Link href={`/analyzer/rules/${rules.id}`} className={contentLinkClass}>
                          {rules.accountName}
                        </Link>
                        {rules.status === "draft" ? " (unverified draft)" : ""}
                      </th>
                      {cells(rules).map((value, index) => (
                        <td key={COLUMNS[index]} className="py-3 pr-4 text-white">
                          {value}
                        </td>
                      ))}
                    </tr>
                  ))}
              </tbody>
            ))}
          </table>
        </div>
        <p className="mt-4 text-sm text-muted">
          These are the accounts the analyzer can check. {name} may offer others.
        </p>
      </section>

      <Section title={`How ${name} drawdown works`}>
        {drawdowns.map((type) => {
          const matching = accounts.filter(({ drawdown }) => drawdown.type === type);
          const example = typical(matching);
          return (
            <p key={type}>
              <strong className="font-semibold text-white">
                {all(matching.length, accounts.length)} {matching.length === 1 ? "has" : "have"} a drawdown{" "}
                {type === "static" ? "that is fixed" : DRAWDOWN_NAMES[type]}.
              </strong>{" "}
              Take the {example.accountName}. {exampleOf(example, /drawdown/)}
            </p>
          );
        })}
      </Section>

      <Section title={`Does ${name} have a daily loss limit?`}>
        {daily.length ? (
          <p>
            {all(daily.length, accounts.length)} {daily.length === 1 ? "has" : "have"} one.{" "}
            {breaches.map((breach) => DAILY_BREACH[breach]).join(" ")} Take the {typical(daily).accountName}.{" "}
            {exampleOf(typical(daily), /daily limit/)}
          </p>
        ) : (
          <p>No. None of these accounts has a separate limit for one day.</p>
        )}
      </Section>

      <Section title={`Does ${name} have a consistency rule?`}>
        {consistent.length ? (
          <p>
            {all(consistent.length, accounts.length)} {consistent.length === 1 ? "has" : "have"} one. Your best day has to
            be {new Intl.ListFormat("en-US", { type: "disjunction" }).format(limits)} of your total profit
            {limits.length > 1 ? ", depending on the account" : ""}. It holds back a pass until it&apos;s met, but it
            doesn&apos;t fail the account. Take the {typical(consistent).accountName}.{" "}
            {exampleOf(typical(consistent), /consistency/)}
          </p>
        ) : (
          <p>Not in these evaluations. One large day can&apos;t hold back a pass.</p>
        )}
      </Section>

      <Section title="Would your trades have passed?">
        <p>
          <Link href="/analyzer" className={contentLinkClass}>
            Check a NinjaTrader 8 export
          </Link>{" "}
          against any of these accounts. The result is free, and your trades stay in your browser unless you buy a
          report.
        </p>
      </Section>

      {sources.length ? (
        <Section title="Where these rules come from">
          <p>
            {excerpts
              ? `We checked them against excerpts of the firm's own pages ${checked}, but haven't read those pages in full.`
              : `We read them on the firm's own pages ${checked}.`}{" "}
            Firms change their rules, so check there before you rely on this page.
          </p>
          <ul className="space-y-2">
            {sources.map((url) => (
              <li key={url}>
                <a href={url} className={`${contentLinkClass} break-all`} target="_blank" rel="noopener noreferrer">
                  {url.replace(/^https:\/\//, "")}
                </a>
              </li>
            ))}
          </ul>
        </Section>
      ) : null}
    </InfoPage>
  );
}
