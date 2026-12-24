/**
 * Runs exports through the engine in the terminal. Nothing is uploaded.
 *
 *   npm run analyze -- --account NAME [--rules ID] [--tz ZONE]
 *     [--copied-from ACCOUNT[,ACCOUNT]] file.csv [more.csv]
 *
 * --copied-from borrows MAE and MFE from the account a trade copier followed.
 */
import { readFileSync } from "node:fs";
import { basename } from "node:path";
import { parseArgs } from "node:util";
import {
  assignTimes,
  borrowExcursions,
  combineTrades,
  evaluate,
  mergePositions,
  parseNinjaTraderCsv,
  rankCopySources,
} from "../lib/analyzer";
import type { CaseResult } from "../lib/analyzer";
import { loadAllRules } from "../lib/analyzer/load-rules";

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    account: { type: "string" },
    rules: { type: "string", default: "topstep-50k" },
    "copied-from": { type: "string" },
    tz: { type: "string", default: "America/New_York" },
  },
});

function stop(message: string): never {
  console.error(message);
  process.exit(1);
}
const money = (cents: number) =>
  (cents / 100).toLocaleString("en-US", { style: "currency", currency: "USD" });

if (positionals.length === 0) stop("Give at least one CSV file.");
const rules = loadAllRules()
  .filter((candidate) => candidate.id === values.rules)
  .sort((a, b) => b.version - a.version)[0];
if (!rules) stop(`No rule file with id "${values.rules}" in content/prop-rules.`);

const files = positionals.map((path) => {
  const result = parseNinjaTraderCsv(readFileSync(path, "utf8"));
  if (!result.ok) stop(`${basename(path)}: ${result.error}`);
  for (const row of result.skipped) console.log(`${basename(path)} line ${row.line} skipped: ${row.reason}`);
  if (result.questions.length > 0) {
    stop(`${basename(path)} needs answers first: ${result.questions.map((q) => q.kind).join(", ")}`);
  }
  for (const warning of result.warnings) {
    if (warning.account === values.account) console.log(`${basename(path)}: ${warning.message}`);
  }
  return result.trades;
});

const { trades, duplicates } = combineTrades(files);
const accounts = [...new Set(trades.map((trade) => trade.account))];
if (!values.account || !accounts.includes(values.account)) {
  stop(`Choose an account with --account. Found: ${accounts.join(", ")}`);
}
if (duplicates > 0) console.log(`${duplicates} trades were in more than one file and counted once.`);

const chosen = trades.filter((trade) => trade.account === values.account);
const positionsOf = (account: string) =>
  mergePositions(
    assignTimes(
      trades.filter((trade) => trade.account === account),
      values.tz,
      rules.sessionRollover,
    ),
  );
const own = positionsOf(values.account);
const copiedFrom = values["copied-from"]?.split(",").map((name) => name.trim()) ?? [];
const unknown = copiedFrom.filter((name) => !accounts.includes(name) || name === values.account);
if (unknown.length > 0) stop(`Can't borrow from ${unknown.join(", ")}. Found: ${accounts.join(", ")}`);
const source = (account: string) => ({ account, positions: positionsOf(account) });
const positions = borrowExcursions(own, copiedFrom.map(source));

if (copiedFrom.length === 0) {
  const others = accounts.filter((account) => account !== values.account);
  const ranked = rankCopySources(own, others.map(source));
  if (ranked.length > 0) {
    console.log("\nAccounts that could supply MAE and MFE, using --copied-from:");
    for (const { account, matched, sameSize } of ranked) {
      console.log(`  ${account}: ${matched} of ${own.length} positions match, ${sameSize} at the same size`);
    }
  }
} else {
  const count = positions.filter((position) => position.borrowedFrom).length;
  console.log(`\nMAE and MFE estimated from ${copiedFrom.join(", ")} for ${count} of ${own.length} positions.`);
}
const evaluation = evaluate(positions, rules);

function print(title: string, result: CaseResult) {
  console.log(`\n${title}: ${result.status}`);
  console.table(
    result.steps.map((step) => ({
      day: step.tradingDay,
      trades: step.position.trades.map((trade) => trade.tradeNumber).join("+"),
      action: step.action + (step.position.approximate ? " (approx.)" : ""),
      net: money(step.position.netProfitCents),
      balance: money(step.balanceCents),
      floor: money(step.floorCents),
      cushion: money(step.cushionCents),
      dayPnl: money(step.dayProfitCents),
      target: `${step.targetPercent.toFixed(1)}%`,
    })),
  );
  if (result.failure) {
    const { rule, tradingDay, moment, valueCents, limitCents } = result.failure;
    const limit = limitCents === null ? "" : `, limit ${money(limitCents)}`;
    console.log(`Broke ${rule} on ${tradingDay} at ${moment}: account value ${money(valueCents)}${limit}`);
  }
  if (result.oversized.length > 0) console.log(`${result.oversized.length} positions were over the contract limit.`);
}

console.log(`\n${rules.firm}, ${rules.accountName} (v${rules.version}, ${rules.status})`);
console.log(`${chosen.length} rows merged into ${positions.length} positions`);
print("Best point first", evaluation.pessimistic);
if (JSON.stringify(evaluation.pessimistic) === JSON.stringify(evaluation.optimistic)) {
  console.log("Worst point first: identical");
} else {
  print("Worst point first", evaluation.optimistic);
}
console.log(`\nVerdict: ${evaluation.verdict}\n${evaluation.explanation}`);
