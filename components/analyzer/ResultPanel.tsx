import type { AccountRules, Analysis, BrokenRule, CaseResult, PendingRule } from "@/lib/analyzer";
import { formatDay, formatMoney, plural } from "@/lib/analyzer/format";
import { BalanceChart } from "./BalanceChart";
import { cardClass, Notice, Stat } from "./ui";

const RULES: Record<BrokenRule, string> = {
  drawdown: "Maximum drawdown",
  dailyLoss: "Daily loss limit",
  maxContracts: "Maximum contracts",
  timeLimit: "Time limit",
};
const PENDING: Record<PendingRule, string> = {
  profitTarget: "reach the profit target",
  minTradingDays: "trade the minimum number of days",
  consistency: "meet the consistency rule",
};

export const HEADLINES = {
  passed: { icon: "✓", text: "These trades would have passed", tone: "border-flux-green/60" },
  failed: { icon: "✕", text: "These trades would have failed", tone: "border-red-400/60" },
  unfinished: { icon: "…", text: "Not passed or failed yet", tone: "border-border" },
  uncertain: { icon: "?", text: "Uncertain", tone: "border-amber-400/60" },
  unverifiable: { icon: "?", text: "Can't be verified", tone: "border-amber-400/60" },
} as const;

const list = new Intl.ListFormat("en-US", { type: "conjunction" });

/** One case in a sentence, without naming the trade. That is in the full report. */
export function outcome(result: CaseResult): string {
  if (result.failure) {
    return `the account breaks the ${RULES[result.failure.rule].toLowerCase()} rule on ${formatDay(result.failure.tradingDay)}`;
  }
  if (result.passedOn) return `the account passes on ${formatDay(result.passedOn.tradingDay)}`;
  return `the account doesn't pass or fail. It still has to ${list.format(result.pending.map((rule) => PENDING[rule]))}`;
}

function explain({ verdict, pessimistic, optimistic, sameStoppingPoint }: Analysis["evaluation"]): string {
  if (verdict === "uncertain") {
    return (
      "NinjaTrader doesn't record whether a trade hit its best or worst price first, and here it decides the result. " +
      `If the best price came first, ${outcome(pessimistic)}. If the worst came first, ${outcome(optimistic)}.`
    );
  }
  if (verdict === "unverifiable") {
    return (
      `Going by closed trades alone, ${outcome(pessimistic)}. But ${plural(pessimistic.unverified.length, "trade")} ` +
      "had no usable high and low prices (MAE and MFE), so we can't rule out a drawdown failure while a trade was open."
    );
  }
  const main = outcome(pessimistic);
  let text = `${main.charAt(0).toUpperCase()}${main.slice(1)}.`;
  if (!sameStoppingPoint && pessimistic.status !== "unfinished") {
    text += ` The exact point depends on price order: if the worst price came first, ${outcome(optimistic)}.`;
  }
  if (verdict === "failed" && pessimistic.unverified.length > 0) {
    text += " Some trades had no usable MAE and MFE, so it may have failed sooner.";
  }
  return text;
}

type Props = {
  analysis: Analysis;
  rules: AccountRules;
  /** Adds the drawdown floor and every trade to the chart. */
  full: boolean;
};

export function ResultPanel({ analysis, rules, full }: Props) {
  const { evaluation } = analysis;
  const { pessimistic: main, verdict } = evaluation;
  const { icon, text, tone } = HEADLINES[verdict];
  const agreedFailure = verdict === "failed" ? main.failure : null;
  const finalBalance = main.failure?.valueCents ?? main.steps.at(-1)?.balanceCents ?? rules.startingBalance;
  const paused = new Set(main.steps.filter((step) => step.action !== "closed").map((step) => step.tradingDay)).size;
  const estimatedTrades = analysis.positions.filter((position) => position.estimatedTrade).length;
  const oversized = main.oversized.length;
  const heldBack =
    main.status === "passed"
      ? undefined
      : main.steps.find((step) => step.pending.length > 0 && !step.pending.includes("profitTarget"));

  return (
    <section aria-labelledby="result-heading" className={`${cardClass} ${tone}`}>
        <div aria-live="polite">
          <p className="text-sm text-muted">
            {rules.firm}, {rules.accountName}
          </p>
          <h2 id="result-heading" className="mt-1 text-2xl font-bold text-white sm:text-3xl">
            <span aria-hidden="true" className="mr-3">
              {icon}
            </span>
            {text}
            {evaluation.estimated ? (
              <span className="ml-3 inline-block rounded-full border border-amber-400/50 px-3 py-1 align-middle text-xs font-semibold text-amber-100">
                Estimated
              </span>
            ) : null}
          </h2>
          <p className="mt-3 max-w-prose leading-relaxed text-muted">{explain(evaluation)}</p>
        </div>

        <dl className="mt-6 grid grid-cols-2 gap-5 lg:grid-cols-4">
          {agreedFailure ? (
            <>
              <Stat label="Failure date" value={formatDay(agreedFailure.tradingDay)} />
              <Stat label="Broken rule" value={RULES[agreedFailure.rule]} />
            </>
          ) : null}
          {verdict === "passed" && main.passedOn ? (
            <Stat label="Pass date" value={formatDay(main.passedOn.tradingDay)} />
          ) : null}
          <Stat label={main.failure ? "Balance at failure" : "Final balance"} value={formatMoney(finalBalance)} />
          <Stat label="Trading days" value={String(main.tradingDays)} />
        </dl>

        {evaluation.estimated || heldBack || paused > 0 || oversized > 0 ? (
          <div className="mt-6 space-y-3">
            {evaluation.estimated ? (
              <Notice tone="warning">
                This result uses estimates from the account you copied
                {estimatedTrades > 0 ? `, including ${plural(estimatedTrades, "trade")} that isn't in your export` : ""}.
                Your real fills may have differed.
              </Notice>
            ) : null}
            {heldBack ? (
              <Notice>
                The balance reached the profit target on {formatDay(heldBack.tradingDay)}, but that wasn&apos;t a pass
                yet. The account still had to {list.format(heldBack.pending.map((rule) => PENDING[rule]))}.
              </Notice>
            ) : null}
            {paused > 0 ? (
              <Notice>
                The daily loss limit paused trading on {plural(paused, "day")}. Later trades on{" "}
                {paused === 1 ? "that day" : "those days"} were left out, as the firm would have blocked them.
              </Notice>
            ) : null}
            {oversized > 0 ? (
              <Notice>
                {plural(oversized, "position")} went over the contract limit. The firm might have rejected{" "}
                {oversized === 1 ? "that order" : "those orders"}, so the real result could differ.
              </Notice>
            ) : null}
          </div>
        ) : null}

        <div className="mt-8">
          {verdict === "uncertain" ? (
            <p className="mb-3 text-sm text-muted">The chart shows the case where the best price came first.</p>
          ) : null}
          <BalanceChart result={main} rules={rules} full={full} />
        </div>
        <p className="mt-6 border-t border-border pt-4 text-sm text-muted">
          Estimate based on uploaded trades. Not financial advice. Not affiliated with any prop firm. Verify current
          rules with the firm.
        </p>
    </section>
  );
}
