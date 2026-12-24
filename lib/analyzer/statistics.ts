import { groupByDay } from "./odds";
import type { Position } from "./positions";
import type { Cents } from "./types";

/** Trading days in a year, used to annualize daily results. */
const YEAR_DAYS = 252;

/** Null means the figure can't be worked out from these trades. */
export interface TradeStatistics {
  totalCents: Cents;
  longCents: Cents;
  shortCents: Cents;
  /** Before fees. */
  grossCents: Cents;
  feesCents: Cents;
  /** Sum of the winners, and of the losers as a positive number. */
  grossProfitCents: Cents;
  grossLossCents: Cents;
  /** Winners divided by losers. Null without a losing trade. */
  profitFactor: number | null;

  trades: number;
  longTrades: number;
  shortTrades: number;
  /** Trades that held both directions at once, so they count as neither. */
  mixedTrades: number;
  contracts: number;
  wins: number;
  losses: number;
  even: number;
  percentProfitable: number;
  longPercentProfitable: number | null;
  shortPercentProfitable: number | null;

  averageTradeCents: number;
  averageWinCents: number | null;
  averageLossCents: number | null;
  /** Average win divided by average loss. */
  winLossRatio: number | null;
  largestWinCents: Cents | null;
  largestLossCents: Cents | null;
  longestWinStreak: number;
  longestLossStreak: number;

  averageTimeMs: number;
  averageWinTimeMs: number | null;
  averageLossTimeMs: number | null;
  /** Over trades with usable values only. */
  averageMaeCents: number | null;
  averageMfeCents: number | null;

  /** Largest fall from a high in the running total, on closed trades. */
  maxDrawdownCents: Cents;
  /** The largest such fall within one trading day. */
  dailyMaxDrawdownCents: Cents;
  /** Total profit divided by maximum drawdown. */
  recoveryFactor: number | null;

  tradingDays: number;
  winningDays: number;
  losingDays: number;
  averageDayCents: number;
  bestDayCents: Cents;
  worstDayCents: Cents;
  tradesPerDay: number;
  /** Spread of the daily results. Needs at least two days. */
  dailyDeviationCents: number | null;
  /** Annualized, from daily results, with no risk-free rate. */
  sharpe: number | null;
  /** Like Sharpe, but only losing days count as risk. */
  sortino: number | null;
}

const sum = (values: number[]) => values.reduce((total, value) => total + value, 0);
const mean = (values: number[]) => (values.length > 0 ? sum(values) / values.length : null);
const known = (values: (number | null)[]) => values.filter((value) => value !== null);

function maxDrawdown(results: Cents[]): Cents {
  let total = 0;
  let high = 0;
  let worst = 0;
  for (const result of results) {
    total += result;
    high = Math.max(high, total);
    worst = Math.max(worst, high - total);
  }
  return worst;
}

function longestStreak(results: Cents[], counts: (result: Cents) => boolean): number {
  let longest = 0;
  let current = 0;
  for (const result of results) {
    current = counts(result) ? current + 1 : 0;
    longest = Math.max(longest, current);
  }
  return longest;
}

/**
 * Figures over every trade, in exit order. Results are after fees, and the
 * fills of one order count as one trade.
 */
export function tradeStatistics(positions: Position[]): TradeStatistics {
  if (positions.length === 0) throw new Error("There are no trades to measure.");
  const net = (list: Position[]) => list.map((position) => position.netProfitCents);
  const time = (list: Position[]) => mean(list.map((position) => position.exitMs - position.entryMs));
  const percentWon = (list: Position[]) =>
    list.length > 0 ? (list.filter((p) => p.netProfitCents > 0).length / list.length) * 100 : null;

  const results = net(positions);
  const wins = positions.filter((position) => position.netProfitCents > 0);
  const losses = positions.filter((position) => position.netProfitCents < 0);
  const long = positions.filter((position) => position.direction === "long");
  const short = positions.filter((position) => position.direction === "short");
  const days = [...groupByDay(positions).values()].map(net);
  const dayTotals = days.map(sum);

  const total = sum(results);
  const fees = sum(positions.map((position) => position.feesCents));
  const grossProfit = sum(net(wins));
  const grossLoss = -sum(net(losses));
  const averageWin = mean(net(wins));
  const averageLoss = mean(net(losses));
  const drawdown = maxDrawdown(results);

  const averageDay = total / days.length;
  const deviation =
    days.length > 1
      ? Math.sqrt(sum(dayTotals.map((day) => (day - averageDay) ** 2)) / (days.length - 1))
      : null;
  const downside = Math.sqrt(sum(dayTotals.map((day) => Math.min(day, 0) ** 2)) / days.length);
  const annualize = (risk: number | null) =>
    risk !== null && risk > 0 && days.length > 1 ? (averageDay / risk) * Math.sqrt(YEAR_DAYS) : null;

  return {
    totalCents: total,
    longCents: sum(net(long)),
    shortCents: sum(net(short)),
    grossCents: total + fees,
    feesCents: fees,
    grossProfitCents: grossProfit,
    grossLossCents: grossLoss,
    profitFactor: grossLoss > 0 ? grossProfit / grossLoss : null,

    trades: positions.length,
    longTrades: long.length,
    shortTrades: short.length,
    mixedTrades: positions.length - long.length - short.length,
    contracts: sum(positions.map((position) => position.contracts)),
    wins: wins.length,
    losses: losses.length,
    even: positions.length - wins.length - losses.length,
    percentProfitable: (wins.length / positions.length) * 100,
    longPercentProfitable: percentWon(long),
    shortPercentProfitable: percentWon(short),

    averageTradeCents: total / positions.length,
    averageWinCents: averageWin,
    averageLossCents: averageLoss,
    winLossRatio: averageWin !== null && averageLoss !== null ? averageWin / -averageLoss : null,
    largestWinCents: wins.length > 0 ? Math.max(...net(wins)) : null,
    largestLossCents: losses.length > 0 ? Math.min(...net(losses)) : null,
    longestWinStreak: longestStreak(results, (result) => result > 0),
    longestLossStreak: longestStreak(results, (result) => result < 0),

    averageTimeMs: time(positions)!,
    averageWinTimeMs: time(wins),
    averageLossTimeMs: time(losses),
    averageMaeCents: mean(known(positions.map((position) => position.maeCents))),
    averageMfeCents: mean(known(positions.map((position) => position.mfeCents))),

    maxDrawdownCents: drawdown,
    dailyMaxDrawdownCents: Math.max(...days.map(maxDrawdown)),
    recoveryFactor: drawdown > 0 ? total / drawdown : null,

    tradingDays: days.length,
    winningDays: dayTotals.filter((day) => day > 0).length,
    losingDays: dayTotals.filter((day) => day < 0).length,
    averageDayCents: averageDay,
    bestDayCents: Math.max(...dayTotals),
    worstDayCents: Math.min(...dayTotals),
    tradesPerDay: positions.length / days.length,
    dailyDeviationCents: deviation,
    sharpe: annualize(deviation),
    sortino: annualize(downside),
  };
}
