"use client";

import {
  MIN_DAYS,
  SMALL_SAMPLE_DAYS,
  type AccountRules,
  type Analysis,
  type Odds,
  type OddsReport,
  type OutcomeCounts,
  type WhatIf,
  type WhatIfChange,
} from "@/lib/analyzer";
import { formatHour, formatShare, formatWholeMoney, plural } from "@/lib/analyzer/format";
import { cardClass, Notice } from "./ui";
import { useOddsReport } from "./useOddsReport";

type Count = "passed" | "failed" | "unfinished";

/** "31%", or "28% to 34%" when the order of prices inside trades matters. */
function range({ pessimistic, optimistic, simulations }: Odds, key: Count): string {
  const [low, high] = [pessimistic[key], optimistic[key]].sort((a, b) => a - b);
  const [from, to] = [formatShare(low, simulations), formatShare(high, simulations)];
  return from === to ? from : `${from} to ${to}`;
}

function daysToPass(odds: Odds): string {
  const medians = [odds.pessimistic, odds.optimistic]
    .map((counts: OutcomeCounts) => counts.medianDaysToPass)
    .filter((days) => days !== null)
    .sort((a, b) => a - b);
  if (medians.length === 0) return "None passed";
  const [low, high] = [medians[0], medians[medians.length - 1]];
  return low === high ? plural(low, "trading day") : `${low} to ${high} trading days`;
}

function name(change: WhatIfChange, rules: AccountRules): string {
  if (change.kind === "size") return `${change.percent}% of your size`;
  if (change.kind === "dailyLossCap") return `Stop for the day after losing ${formatWholeMoney(change.capCents)}`;
  return `No new trades from ${formatHour(change.hour, rules.sessionRollover.timeZone)}`;
}

function detail({ change, affected, keptAtOneContract }: WhatIf): string {
  if (change.kind !== "size") return `Leaves out ${plural(affected, "trade")}`;
  const stuck = keptAtOneContract > 0 ? `, ${plural(keptAtOneContract, "trade")} couldn't go that low` : "";
  return `Resizes ${plural(affected, "trade")}${stuck}`;
}

function points(improvement: number): string {
  // Under a point is within the noise of the simulations.
  if (Math.abs(improvement) < 1) return "About the same";
  const rounded = Math.round(improvement);
  return `${rounded > 0 ? "+" : "−"}${plural(Math.abs(rounded), "point")}`;
}

export function OddsPanel({ analysis, rules }: { analysis: Analysis; rules: AccountRules }) {
  const result = useOddsReport(analysis.positions, rules);
  if (result.status !== "done") {
    return (
      <section className={cardClass} aria-labelledby="odds-heading">
        <h2 id="odds-heading" className="text-xl font-bold text-white">
          Pass odds
        </h2>
        <p role="status" className="mt-3 text-sm text-muted">
          {result.status === "running"
            ? "Running 10,000 simulated evaluations…"
            : "The simulations couldn't run in this browser. Reload the page to try again."}
        </p>
      </section>
    );
  }
  const { report } = result;
  return (
    <>
      <PassOdds report={report} analysis={analysis} rules={rules} />
      {report.odds ? <WhatIfs report={report} odds={report.odds} rules={rules} /> : null}
    </>
  );
}

function PassOdds({ report, analysis, rules }: { report: OddsReport; analysis: Analysis; rules: AccountRules }) {
  const { odds, historyDays } = report;
  const unverified = analysis.positions.filter((p) => p.maeCents === null || p.mfeCents === null).length;
  const estimated = analysis.positions.some((p) => p.borrowedFrom !== null);

  return (
    <section className={cardClass} aria-labelledby="odds-heading">
      <h2 id="odds-heading" className="text-xl font-bold text-white">
        Pass odds
      </h2>
      {odds === null ? (
        <p className="mt-3 max-w-prose text-muted">
          Your trades cover {plural(historyDays, "trading day")}. We need at least {MIN_DAYS}{" "}before the odds mean
          anything, so we don&apos;t show them. Add more exports to see them.
        </p>
      ) : (
        <>
          <p className="mt-3 text-4xl font-bold text-white">{range(odds, "passed")}</p>
          <p className="mt-1 max-w-prose text-muted">
            of {odds.simulations.toLocaleString("en-US")} simulated evaluations passed.
          </p>
          <dl className="mt-6 grid grid-cols-2 gap-5 sm:grid-cols-3">
            {[
              ["Failed", range(odds, "failed")],
              ["Unfinished", range(odds, "unfinished")],
              ["Typical time to pass", daysToPass(odds)],
            ].map(([label, value]) => (
              <div key={label}>
                <dt className="text-sm text-muted">{label}</dt>
                <dd className="mt-1 text-lg font-semibold text-white">{value}</dd>
              </div>
            ))}
          </dl>
          <div className="mt-6 space-y-3">
            {historyDays < SMALL_SAMPLE_DAYS ? (
              <Notice tone="warning">
                Small sample: these odds rest on only {historyDays} trading days. A few good or bad days could change
                them a lot. {SMALL_SAMPLE_DAYS} or more is better.
              </Notice>
            ) : null}
            {unverified > 0 ? (
              <Notice tone="warning">
                {plural(unverified, "trade")}{" "}had no usable high and low prices, so drawdown while a trade was open
                isn&apos;t counted for them. The real odds may be lower.
              </Notice>
            ) : null}
            {estimated ? (
              <Notice tone="warning">These odds use estimates from the account you copied.</Notice>
            ) : null}
          </div>
          <p className="mt-6 max-w-prose text-sm text-muted">
            This assumes your future trading resembles these {historyDays} days. It may not.
          </p>
          <details className="mt-3 text-sm text-muted">
            <summary className="cursor-pointer hover:text-white">How this is worked out</summary>
            <div className="mt-3 max-w-prose space-y-2">
              <p>
                Each simulation starts a new account and picks your trading days at random. A day can come up more than
                once, and its trades stay together in their original order.
              </p>
              <p>
                It runs until the account passes, fails, or{" "}
                {rules.timeLimit
                  ? "reaches the firm's time limit."
                  : `reaches ${odds.horizonDays} trading days, which counts as unfinished.`}
              </p>
              <p>
                A range means the result depends on whether trades hit their best or worst price first, which the export
                doesn&apos;t show. The typical time is the median of the simulations that passed.
              </p>
            </div>
          </details>
        </>
      )}
    </section>
  );
}

function WhatIfs({ report, odds, rules }: { report: OddsReport; odds: Odds; rules: AccountRules }) {
  const { whatIfs, smallestSize } = report;
  const has = (kind: WhatIfChange["kind"]) => whatIfs.some((whatIf) => whatIf.change.kind === kind);
  const cell = "px-2 py-3 align-top sm:px-3";

  return (
    <section className={cardClass} aria-labelledby="what-if-heading">
      <h2 id="what-if-heading" className="text-xl font-bold text-white">
        What-if tests
      </h2>
      <p className="mt-3 max-w-prose text-muted">
        How the odds change if the same trades had been taken differently. These are tests in hindsight, not
        recommendations. The best of several tests often looks better than it really is.
      </p>
      {whatIfs.length > 0 ? (
        <div className="mt-5 overflow-x-auto" tabIndex={0} role="region" aria-labelledby="what-if-heading">
          <table className="w-full text-left text-sm">
            <thead className="text-muted">
              <tr>
                <th scope="col" className="px-2 py-2 font-medium sm:px-3">Change</th>
                <th scope="col" className="px-2 py-2 font-medium sm:px-3">Pass odds</th>
                <th scope="col" className="px-2 py-2 font-medium sm:px-3">Difference</th>
              </tr>
            </thead>
            <tbody className="tabular-nums text-white">
              <tr className="border-t border-border bg-surface-elevated">
                <th scope="row" className={`${cell} font-medium`}>As you traded</th>
                <td className={cell}>{range(odds, "passed")}</td>
                <td className={cell}>–</td>
              </tr>
              {whatIfs.map((whatIf) => (
                <tr key={name(whatIf.change, rules)} className="border-t border-border">
                  <th scope="row" className={`${cell} font-medium`}>
                    {name(whatIf.change, rules)}
                    <span className="block font-normal text-muted">{detail(whatIf)}</span>
                  </th>
                  <td className={cell}>{range(whatIf.odds, "passed")}</td>
                  <td className={cell}>{points(whatIf.improvement)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
      <ul className="mt-5 max-w-prose list-disc space-y-1 pl-5 text-sm text-muted">
        {smallestSize ? (
          <li>
            A smaller size can&apos;t be tested, because every trade was already one contract. Going smaller would take
            a micro contract, where one exists.
          </li>
        ) : (
          <li>Sizes are whole contracts, rounded down, and never below one.</li>
        )}
        {has("dailyLossCap") ? (
          <li>
            The daily loss cap only acts after a trade closes. The export can&apos;t show where an open trade would have
            been stopped, so a day can still lose more than the cap.
          </li>
        ) : (
          <li>No daily loss cap we tried would have changed anything.</li>
        )}
        {has("cutoff") ? null : <li>No cutoff time was tested, because none would leave out between 10% and 50% of trades.</li>}
      </ul>
    </section>
  );
}
