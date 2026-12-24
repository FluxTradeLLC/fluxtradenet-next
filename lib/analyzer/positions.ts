import { isMicro, rootSymbol } from "./contracts";
import type { TimedTrade } from "./time";
import type { Cents, Direction } from "./types";

/** One or more export rows that were open together, treated as a single trade. */
export interface Position {
  /** The export rows, in entry order. */
  trades: TimedTrade[];
  instruments: string[];
  /** Null when the rows went in both directions. */
  direction: Direction | null;
  entryMs: number;
  exitMs: number;
  tradingDay: string;
  netProfitCents: Cents;
  /** Fees already taken out of the net profit. */
  feesCents: Cents;
  /** Sums of the rows' values. Null if any row has none. */
  maeCents: Cents | null;
  mfeCents: Cents | null;
  /** Contracts traded, counting every row. */
  contracts: number;
  /** The most contracts open at once. */
  peakStandard: number;
  peakMicro: number;
  /**
   * True when the rows were not simply fills of one order. Their best and worst
   * points may not have come together, so the summed MAE and MFE may be too big.
   */
  approximate: boolean;
  /** Account the MAE and MFE were estimated from, or null if they are its own. */
  borrowedFrom: string | null;
  /** True for a trade that isn't in the export, estimated from a copied account. */
  estimatedTrade: boolean;
}

/** Export times are whole seconds, so fills of one order can differ by one. */
const FILL_TOLERANCE_MS = 1000;

/**
 * Merges the overlapping rows of one account into positions, in exit order.
 * A trade that starts the second another ends is a new position (a reversal).
 */
export function mergePositions(trades: TimedTrade[]): Position[] {
  if (new Set(trades.map((trade) => trade.account)).size > 1) {
    throw new Error("Choose one account before merging trades.");
  }

  const ordered = [...trades].sort(
    (a, b) => a.entryMs - b.entryMs || a.exitMs - b.exitMs || a.line - b.line,
  );
  const groups: TimedTrade[][] = [];
  let groupEnd = -Infinity;
  for (const trade of ordered) {
    const group = groups.at(-1);
    if (group && (trade.entryMs < groupEnd || trade.entryMs === group.at(-1)!.entryMs)) {
      group.push(trade);
      groupEnd = Math.max(groupEnd, trade.exitMs);
    } else {
      groups.push([trade]);
      groupEnd = trade.exitMs;
    }
  }
  return groups.map(toPosition).sort((a, b) => a.exitMs - b.exitMs);
}

function toPosition(trades: TimedTrade[]): Position {
  const sum = (key: "maeCents" | "mfeCents"): Cents | null =>
    trades.some((trade) => trade[key] === null)
      ? null
      : trades.reduce((total, trade) => total + trade[key]!, 0);
  const spread = (key: "entryMs" | "exitMs") => {
    const times = trades.map((trade) => trade[key]);
    return Math.max(...times) - Math.min(...times);
  };

  const last = trades.reduce((a, b) => (b.exitMs > a.exitMs ? b : a));
  const instruments = [...new Set(trades.map((trade) => trade.instrument))];
  const directions = new Set(trades.map((trade) => trade.direction));

  return {
    trades,
    instruments,
    direction: directions.size === 1 ? trades[0].direction : null,
    entryMs: trades[0].entryMs,
    exitMs: last.exitMs,
    tradingDay: last.tradingDay,
    netProfitCents: trades.reduce((total, trade) => {
      if (trade.netProfitCents === null) {
        throw new Error("Answer the parser's questions before running the engine.");
      }
      return total + trade.netProfitCents;
    }, 0),
    feesCents: trades.reduce((total, trade) => total + trade.feesCents, 0),
    maeCents: sum("maeCents"),
    mfeCents: sum("mfeCents"),
    contracts: trades.reduce((total, trade) => total + trade.quantity, 0),
    ...peakContracts(trades),
    approximate:
      instruments.length > 1 ||
      directions.size > 1 ||
      spread("entryMs") > FILL_TOLERANCE_MS ||
      spread("exitMs") > FILL_TOLERANCE_MS,
    borrowedFrom: null,
    estimatedTrade: false,
  };
}

function peakContracts(trades: TimedTrade[]): { peakStandard: number; peakMicro: number } {
  // The peak always falls on some trade's entry. Same-second trades count.
  let peakStandard = 0;
  let peakMicro = 0;
  for (const at of trades) {
    let standard = 0;
    let micro = 0;
    for (const trade of trades) {
      const open =
        trade.entryMs === at.entryMs || (trade.entryMs < at.entryMs && at.entryMs < trade.exitMs);
      if (!open) continue;
      if (isMicro(rootSymbol(trade.instrument))) micro += trade.quantity;
      else standard += trade.quantity;
    }
    peakStandard = Math.max(peakStandard, standard);
    peakMicro = Math.max(peakMicro, micro);
  }
  return { peakStandard, peakMicro };
}
