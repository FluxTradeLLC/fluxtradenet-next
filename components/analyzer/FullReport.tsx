"use client";

import { useEffect, useMemo } from "react";
import {
  explainDecision,
  tradeStatistics,
  type AccountRules,
  type Analysis,
  type CaseResult,
  type Position,
  type TradeStatistics,
} from "@/lib/analyzer";
import { bestDayLimit } from "@/lib/analyzer/describe-rules";
import { formatClock, formatDay, formatDuration, formatMoney, plural } from "@/lib/analyzer/format";
import { MIN_DAYS } from "@/lib/analyzer/odds";
import { OddsPanel } from "./OddsPanel";
import { HEADLINES, outcome } from "./ResultPanel";
import { cardClass, Notice, Stat } from "./ui";

type Props = {
  analysis: Analysis;
  rules: AccountRules;
  timeZone: string;
  /** The same trades under every real evaluation of the same size. */
  comparison: { rules: AccountRules; analysis: Analysis }[];
};

export function FullReport({ analysis, rules, timeZone, comparison }: Props) {
  // A printed page can't be clicked, so print every collapsed part open.
  useEffect(() => {
    const opened: HTMLDetailsElement[] = [];
    const before = () => {
      for (const details of document.querySelectorAll<HTMLDetailsElement>("[data-report] details:not([open])")) {
        details.open = true;
        opened.push(details);
      }
    };
    const after = () => {
      for (const details of opened.splice(0)) details.open = false;
    };
    window.addEventListener("beforeprint", before);
    window.addEventListener("afterprint", after);
    return () => {
      window.removeEventListener("beforeprint", before);
      window.removeEventListener("afterprint", after);
    };
  }, []);

  return (
    <>
      <DecidingTrade analysis={analysis} rules={rules} timeZone={timeZone} />
      <Consistency result={analysis.evaluation.pessimistic} rules={rules} />
      <Statistics positions={analysis.positions} />
      <OddsPanel analysis={analysis} rules={rules} />
      {comparison.length > 1 ? <Comparison entries={comparison} /> : null}
    </>
  );
}

function DecidingTrade({ analysis, rules, timeZone }: Omit<Props, "comparison">) {
  const { pessimistic, optimistic, sameStoppingPoint } = analysis.evaluation;
  const cases = [{ title: "If each trade's best price came first", result: pessimistic }];
  if (!sameStoppingPoint) cases.push({ title: "If each trade's worst price came first", result: optimistic });

  return (
    <section className={cardClass} aria-labelledby="deciding-heading">
      <h2 id="deciding-heading" className="text-xl font-bold text-white">
        What decided the result
      </h2>
      <div className={cases.length > 1 ? "mt-5 grid gap-8 md:grid-cols-2" : "mt-5"}>
        {cases.map(({ title, result }) => {
          const { position, steps } = explainDecision(result, rules);
          return (
            <div key={title}>
              {cases.length > 1 ? <h3 className="mb-3 font-semibold text-white">{title}</h3> : null}
              {position ? <TradeDetails position={position} timeZone={timeZone} /> : null}
              <ol className="mt-4 max-w-prose list-decimal space-y-2 pl-5 text-muted">
                {steps.map((step) => (
                  <li key={step}>{step}</li>
                ))}
              </ol>
            </div>
          );
        })}
      </div>
    </section>
  );
}

function TradeDetails({ position, timeZone }: { position: Position; timeZone: string }) {
  const numbers = position.trades.map((trade) => trade.tradeNumber).filter(Boolean);
  const name = position.estimatedTrade
    ? "Estimated trade, not in your export"
    : `${numbers.length > 1 ? "Trades" : "Trade"} ${numbers.join(", ")}`;
  const side = position.direction === null ? "" : position.direction === "long" ? "Long " : "Short ";
  const money = (cents: number | null) => (cents === null ? "Not in export" : formatMoney(cents));
  return (
    <div className="rounded-xl border border-border bg-surface-elevated p-4">
      <p className="font-semibold text-white">{name}</p>
      <p className="mt-1 text-sm text-muted">
        {side}
        {position.contracts} {position.instruments.join(" and ")}, {formatDay(position.tradingDay)},{" "}
        {formatClock(position.entryMs, timeZone)} to {formatClock(position.exitMs, timeZone)}
      </p>
      <dl className="mt-4 grid grid-cols-3 gap-4">
        <Stat label="Net result" value={formatMoney(position.netProfitCents)} />
        <Stat label="Worst point" value={money(position.maeCents === null ? null : -position.maeCents)} />
        <Stat label="Best point" value={money(position.mfeCents)} />
      </dl>
    </div>
  );
}

function Consistency({ result, rules }: { result: CaseResult; rules: AccountRules }) {
  const { consistency } = rules;
  // Profit by day, up to where the evaluation stopped.
  const days = new Map<string, number>();
  for (const step of result.steps) days.set(step.tradingDay, step.dayProfitCents);
  const profit = result.steps.at(-1)?.totalProfitCents ?? 0;
  const share = profit > 0 ? (result.bestDayCents / profit) * 100 : null;
  const required = result.consistencyRequiredCents;

  return (
    <section className={cardClass} aria-labelledby="consistency-heading">
      <h2 id="consistency-heading" className="text-xl font-bold text-white">
        Consistency
      </h2>
      <p className="mt-3 max-w-prose text-muted">
        {consistency
          ? `The best day has to be ${bestDayLimit(consistency)} of the total profit.`
          : "This evaluation has no consistency rule. This is how evenly your profit was spread anyway."}
      </p>
      <dl className="mt-5 grid grid-cols-2 gap-5 lg:grid-cols-4">
        <Stat label="Best day" value={formatMoney(result.bestDayCents)} />
        <Stat label="Total profit" value={formatMoney(profit)} />
        <Stat label="Best day's share" value={share === null ? "No profit" : `${share.toFixed(1)}%`} />
        {required !== null ? <Stat label="Profit required" value={formatMoney(required)} /> : null}
      </dl>
      {required !== null ? (
        <p className="mt-5 max-w-prose text-muted">
          {profit >= required
            ? "The consistency rule was met when the evaluation stopped."
            : `The rule wasn't met. With that best day, the account needed ${formatMoney(required - profit)} more profit.`}
        </p>
      ) : null}
      <details className="mt-5 text-sm">
        <summary className="cursor-pointer text-muted hover:text-white">Show profit by day</summary>
        <table className="mt-3 w-full max-w-sm text-left tabular-nums">
          <thead className="text-muted">
            <tr>
              <th scope="col" className="py-1 font-medium">Trading day</th>
              <th scope="col" className="py-1 text-right font-medium">Net profit</th>
            </tr>
          </thead>
          <tbody className="text-white">
            {[...days].map(([day, cents]) => (
              <tr key={day} className="border-t border-border">
                <td className="py-1">{formatDay(day)}</td>
                <td className="py-1 text-right">{formatMoney(cents)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="mt-3 text-muted">Only trades that closed before the evaluation stopped are counted.</p>
      </details>
    </section>
  );
}

function statisticGroups(s: TradeStatistics): [string, [string, string][]][] {
  const money = (cents: number | null) => (cents === null ? "–" : formatMoney(Math.round(cents)));
  const ratio = (value: number | null) => (value === null ? "–" : value.toFixed(2));
  const percent = (value: number | null) => (value === null ? "–" : `${value.toFixed(1)}%`);
  const time = (ms: number | null) => (ms === null ? "–" : formatDuration(ms));
  const count = (value: number) => value.toLocaleString("en-US");
  return [
    [
      "Profit and loss",
      [
        ["Total PnL", money(s.totalCents)],
        ["Long PnL", money(s.longCents)],
        ["Short PnL", money(s.shortCents)],
        ["PnL before fees", money(s.grossCents)],
        ["Fees", money(s.feesCents)],
        ["Sum of winners", money(s.grossProfitCents)],
        ["Sum of losers", money(-s.grossLossCents)],
        ["Profit factor", ratio(s.profitFactor)],
      ],
    ],
    [
      "Trades",
      [
        ["# trades", count(s.trades)],
        ["% profitable", percent(s.percentProfitable)],
        ["# wins", count(s.wins)],
        ["# losses", count(s.losses)],
        ["# even", count(s.even)],
        ["Contracts", count(s.contracts)],
        ["Long trades", `${count(s.longTrades)} (${percent(s.longPercentProfitable)} won)`],
        ["Short trades", `${count(s.shortTrades)} (${percent(s.shortPercentProfitable)} won)`],
      ],
    ],
    [
      "Risk",
      [
        ["Total max drawdown", money(s.maxDrawdownCents)],
        ["Daily max drawdown", money(s.dailyMaxDrawdownCents)],
        ["Recovery factor", ratio(s.recoveryFactor)],
        ["Sharpe ratio", ratio(s.sharpe)],
        ["Sortino ratio", ratio(s.sortino)],
        ["Daily deviation", money(s.dailyDeviationCents)],
        ["Average worst point", money(s.averageMaeCents === null ? null : -s.averageMaeCents)],
        ["Average best point", money(s.averageMfeCents)],
      ],
    ],
    [
      "Typical trade",
      [
        ["Average trade", money(s.averageTradeCents)],
        ["Average win", money(s.averageWinCents)],
        ["Average loss", money(s.averageLossCents)],
        ["Win/loss ratio", ratio(s.winLossRatio)],
        ["Largest win", money(s.largestWinCents)],
        ["Largest loss", money(s.largestLossCents)],
        ["Longest win streak", count(s.longestWinStreak)],
        ["Longest loss streak", count(s.longestLossStreak)],
        ["Average time in trade", time(s.averageTimeMs)],
        ["Average time in wins", time(s.averageWinTimeMs)],
        ["Average time in losses", time(s.averageLossTimeMs)],
      ],
    ],
    [
      "Days",
      [
        ["Trading days", count(s.tradingDays)],
        ["Winning days", count(s.winningDays)],
        ["Losing days", count(s.losingDays)],
        ["Average day", money(s.averageDayCents)],
        ["Best day", money(s.bestDayCents)],
        ["Worst day", money(s.worstDayCents)],
        ["Trades per day", s.tradesPerDay.toFixed(1)],
      ],
    ],
  ];
}

function Statistics({ positions }: { positions: Position[] }) {
  const stats = useMemo(() => tradeStatistics(positions), [positions]);
  return (
    <section className={cardClass} aria-labelledby="statistics-heading">
      <h2 id="statistics-heading" className="text-xl font-bold text-white">
        Statistics
      </h2>
      <p className="mt-3 max-w-prose text-muted">
        All {plural(stats.trades, "trade")} in your upload, including any after the evaluation would have stopped.
        Results are after fees.
      </p>
      {stats.tradingDays < MIN_DAYS ? (
        <div className="mt-4">
          <Notice tone="warning">
            Small sample: with {plural(stats.tradingDays, "trading day")}, ratios such as Sharpe can swing widely.
          </Notice>
        </div>
      ) : null}
      <div className="mt-6 grid gap-x-10 gap-y-7 md:grid-cols-2 print:grid-cols-2">
        {statisticGroups(stats).map(([title, rows]) => (
          <div key={title} className="break-inside-avoid">
            <h3 className="font-semibold text-white">{title}</h3>
            <dl className="mt-2 text-sm">
              {rows.map(([label, value]) => (
                <div key={label} className="flex justify-between gap-4 border-t border-border py-1.5">
                  <dt className="text-muted">{label}</dt>
                  <dd className="text-right text-white tabular-nums">{value}</dd>
                </div>
              ))}
            </dl>
          </div>
        ))}
      </div>
      <details className="mt-6 text-sm text-muted">
        <summary className="cursor-pointer hover:text-white">How these are worked out</summary>
        <ul className="mt-3 max-w-prose list-disc space-y-1 pl-5">
          <li>
            Rows that were open together count as one trade, so NinjaTrader may show a higher number of trades.
            {stats.mixedTrades > 0
              ? ` ${plural(stats.mixedTrades, "trade")} held both directions, so long and short don't add up to the total.`
              : ""}
          </li>
          <li>Profit factor is the sum of winners divided by the sum of losers.</li>
          <li>
            Drawdown is the largest fall from a high in your running total, counting closed trades only. The daily
            figure starts again each day.
          </li>
          <li>Recovery factor is total PnL divided by total max drawdown.</li>
          <li>
            Sharpe is the average day divided by the daily deviation, times the square root of 252. It uses the days
            you traded and no risk-free rate. Sortino counts only losing days as risk.
          </li>
          <li>A dash means the trades don&apos;t allow that figure.</li>
        </ul>
      </details>
    </section>
  );
}

function Comparison({ entries }: { entries: Props["comparison"] }) {
  const cell = "px-2 py-3 align-top sm:px-3";
  return (
    <section className={cardClass} aria-labelledby="comparison-heading">
      <h2 id="comparison-heading" className="text-xl font-bold text-white">
        Other account types
      </h2>
      <p className="mt-3 max-w-prose text-muted">The same trades under every evaluation of this size that we have rules for.</p>
      <table className="mt-5 w-full text-left text-sm">
        <thead className="text-muted">
          <tr>
            <th scope="col" className="px-2 py-2 font-medium sm:px-3">Account</th>
            <th scope="col" className="px-2 py-2 font-medium sm:px-3">Result</th>
          </tr>
        </thead>
        <tbody className="text-white">
          {entries.map(({ rules, analysis: { evaluation } }) => {
            const { icon, text } = HEADLINES[evaluation.verdict];
            const summary = outcome(evaluation.pessimistic);
            return (
              <tr key={rules.id} className="border-t border-border">
                <th scope="row" className={`${cell} font-medium`}>
                  {rules.accountName}
                  <span className="block font-normal text-muted">
                    {rules.firm}
                    {rules.status === "draft" ? ", unverified draft" : ""}
                  </span>
                </th>
                <td className={cell}>
                  <span aria-hidden="true">{icon}</span> {text}
                  {evaluation.verdict === "uncertain" ? null : (
                    <span className="block text-muted">{`${summary.charAt(0).toUpperCase()}${summary.slice(1)}.`}</span>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </section>
  );
}
