import { wallToUtcMs } from "./time";
import type { ParsedTrade } from "./types";

/**
 * The trades open at the same time as another in their account.
 *
 * Exports only have one-second precision. Trades that start in the same second
 * count as overlapping, but one that starts the second another ends does not:
 * that is how a reversal looks.
 */
export function findOverlaps(trades: ParsedTrade[]): Set<ParsedTrade> {
  const byAccount = new Map<string, { trade: ParsedTrade; start: number; end: number }[]>();
  for (const trade of trades) {
    const spans = byAccount.get(trade.account) ?? [];
    spans.push({
      trade,
      start: wallToUtcMs(trade.entryTime),
      end: wallToUtcMs(trade.exitTime),
    });
    byAccount.set(trade.account, spans);
  }

  const overlapping = new Set<ParsedTrade>();
  for (const spans of byAccount.values()) {
    spans.sort((a, b) => a.start - b.start || a.end - b.end);
    // The latest-ending earlier span is the only one that needs comparing.
    let widest = spans[0];
    for (let i = 1; i < spans.length; i++) {
      const span = spans[i];
      const previous = spans[i - 1];
      if (span.start < widest.end) {
        overlapping.add(span.trade).add(widest.trade);
      }
      if (span.start === previous.start) {
        overlapping.add(span.trade).add(previous.trade);
      }
      if (span.end > widest.end) widest = span;
    }
  }
  return overlapping;
}
