import { drawDays, groupByDay, MIN_DAYS, simulate, type Odds } from "./odds";
import type { Position } from "./positions";
import type { AccountRules } from "./rules";
import { instantToWall } from "./time";
import type { Cents } from "./types";

export type WhatIfChange =
  | { kind: "size"; percent: number }
  | { kind: "dailyLossCap"; capCents: Cents }
  /** No new trades from this hour (0 to 23) on, in the firm's session time zone. */
  | { kind: "cutoff"; hour: number };

export interface WhatIf {
  change: WhatIfChange;
  odds: Odds;
  /** Percentage points added to the middle of the pass-odds range. */
  improvement: number;
  /** Trades that were resized or left out. */
  affected: number;
  /** For a size test, trades that couldn't be reduced in step with the rest. */
  keptAtOneContract: number;
}

export interface OddsReport {
  historyDays: number;
  /** Null when there are too few days. */
  odds: Odds | null;
  /** Best improvement first. */
  whatIfs: WhatIf[];
  /** True when every trade is already a single contract. */
  smallestSize: boolean;
}

export const SIZES = [75, 50, 25];
/** Caps to test, as a share of the maximum drawdown. */
export const CAP_PERCENTS = [20, 30, 40];
/** A cutoff must leave out some trades to matter, and keep most to mean much. */
const MIN_CUT_SHARE = 0.1;
const MAX_CUT_SHARE = 0.5;

/** Whole contracts only, rounded down, and never below one. */
export function resizeContracts(contracts: number, percent: number): number {
  return Math.max(1, Math.floor((contracts * percent) / 100));
}

export function resize(position: Position, percent: number): Position {
  const contracts = resizeContracts(position.contracts, percent);
  if (contracts === position.contracts) return position;
  const scale = (value: number) => Math.round((value * contracts) / position.contracts);
  return {
    ...position,
    contracts,
    netProfitCents: scale(position.netProfitCents),
    feesCents: scale(position.feesCents),
    maeCents: position.maeCents === null ? null : scale(position.maeCents),
    mfeCents: position.mfeCents === null ? null : scale(position.mfeCents),
    peakStandard: scale(position.peakStandard),
    peakMicro: scale(position.peakMicro),
  };
}

/**
 * Leaves out the rest of a day once its closed trades have lost `cap`. The
 * export can't show where an open trade would have been stopped, so the trade
 * that crosses the cap keeps its full loss.
 */
export function capDailyLoss(day: Position[], cap: Cents): Position[] {
  let total = 0;
  const kept: Position[] = [];
  for (const position of day) {
    if (total <= -cap) break;
    kept.push(position);
    total += position.netProfitCents;
  }
  return kept;
}

/** Minutes from the start of the trading session to the trade's entry. */
function sessionMinute(minutes: number, rules: AccountRules): number {
  const [hour, minute] = rules.sessionRollover.time.split(":").map(Number);
  return (minutes - (hour * 60 + minute) + 1440) % 1440;
}

/** Runs the pass odds, then every what-if test on the same simulated days. */
export function buildOddsReport(
  positions: Position[],
  rules: AccountRules,
  options?: { simulations?: number; seed?: number },
): OddsReport {
  const history = [...groupByDay(positions)].map(([tradingDay, trades]) => ({
    tradingDay,
    positions: trades,
  }));
  const smallestSize = positions.every((position) => position.contracts === 1);
  if (history.length < MIN_DAYS) {
    return { historyDays: history.length, odds: null, whatIfs: [], smallestSize };
  }

  const draws = drawDays(history.length, rules, options);
  const base = simulate(history, rules, draws);
  const middle = (odds: Odds) =>
    ((odds.pessimistic.passed + odds.optimistic.passed) / 2 / odds.simulations) * 100;
  const whatIfs: WhatIf[] = [];
  const seen = new Set<string>();

  const test = (change: WhatIfChange, edit: (day: Position[]) => Position[], keptAtOneContract = 0) => {
    const edited = history.map((day) => ({ ...day, positions: edit(day.positions) }));
    const before = new Set(positions);
    const after = edited.flatMap((day) => day.positions);
    const unchanged = after.filter((position) => before.has(position)).length;
    const affected = positions.length - unchanged;
    if (affected === 0) return;
    // Two settings can come to the same trades. One result is enough.
    const key = after.map((p) => `${p.entryMs}:${p.exitMs}:${p.contracts}`).join();
    if (seen.has(key)) return;
    seen.add(key);
    const odds = simulate(edited, rules, draws);
    whatIfs.push({ change, odds, improvement: middle(odds) - middle(base), affected, keptAtOneContract });
  };

  for (const percent of SIZES) {
    const stuck = positions.filter((position) => (position.contracts * percent) / 100 < 1).length;
    test({ kind: "size", percent }, (day) => day.map((position) => resize(position, percent)), stuck);
  }

  for (const percent of CAP_PERCENTS) {
    // To the nearest $50.
    const capCents = Math.max(1, Math.round((rules.drawdown.amount * percent) / 100 / 5_000)) * 5_000;
    test({ kind: "dailyLossCap", capCents }, (day) => capDailyLoss(day, capCents));
  }

  const entered = new Map(
    positions.map((position) => {
      const wall = instantToWall(position.entryMs, rules.sessionRollover.timeZone);
      return [position, sessionMinute(wall.hour * 60 + wall.minute, rules)];
    }),
  );
  // Latest first, so of several hours that cut the same trades the closest wins.
  const hours = Array.from({ length: 24 }, (_, hour) => ({ hour, cutoff: sessionMinute(hour * 60, rules) }));
  for (const { hour, cutoff } of hours.sort((a, b) => b.cutoff - a.cutoff)) {
    const isCut = (position: Position) => entered.get(position)! >= cutoff;
    const share = positions.filter(isCut).length / positions.length;
    if (share < MIN_CUT_SHARE || share > MAX_CUT_SHARE) continue;
    test({ kind: "cutoff", hour }, (day) => day.filter((position) => !isCut(position)));
  }

  whatIfs.sort((a, b) => b.improvement - a.improvement);
  return { historyDays: history.length, odds: base, whatIfs, smallestSize };
}
