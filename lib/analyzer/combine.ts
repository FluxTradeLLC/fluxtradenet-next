import { wallToUtcMs } from "./time";
import type { ParsedTrade } from "./types";

function identity(trade: ParsedTrade): string {
  return JSON.stringify([
    trade.account,
    trade.instrument,
    trade.direction,
    trade.quantity,
    trade.entryPrice,
    trade.exitPrice,
    wallToUtcMs(trade.entryTime),
    wallToUtcMs(trade.exitTime),
    trade.netProfitCents,
  ]);
}

/**
 * Joins the trades of several exports, such as one saved each day. A trade
 * that appears in more than one file is counted once. Trade numbers can't be
 * used for that, because NinjaTrader restarts them in every export.
 *
 * Identical rows inside one file are separate fills, so they are all kept.
 */
export function combineTrades(files: ParsedTrade[][]): {
  trades: ParsedTrade[];
  duplicates: number;
} {
  const kept = new Map<string, number>();
  const trades: ParsedTrade[] = [];
  let duplicates = 0;
  for (const file of files) {
    const seenHere = new Map<string, number>();
    for (const trade of file) {
      const key = identity(trade);
      const count = (seenHere.get(key) ?? 0) + 1;
      seenHere.set(key, count);
      if (count > (kept.get(key) ?? 0)) {
        kept.set(key, count);
        trades.push(trade);
      } else {
        duplicates++;
      }
    }
  }
  return { trades, duplicates };
}
