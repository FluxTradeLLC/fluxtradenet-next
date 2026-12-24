import { matchPositions, type CopySource } from "./borrow";
import type { Position } from "./positions";
import type { Cents } from "./types";

/** Fewer matches than this could be chance, so nothing is estimated. */
const MIN_MATCHES = 3;
/** The copied account must explain at least this share of its own trades. */
const MIN_MATCH_SHARE = 0.5;
/** How far the ending balance may move an estimate before we distrust it. */
const MAX_ADJUSTMENT = 0.25;

function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

/**
 * Trades the copied account made that this account's export doesn't have, sized
 * and charged fees the way this account's matching trades were. Only covers the
 * days between this account's first and last trades.
 *
 * A trade may be absent because the copier really skipped it, so the user has
 * to confirm each one.
 */
export function findMissingTrades(positions: Position[], source: CopySource): Position[] {
  if (positions.length === 0) return [];
  const days = positions.map((position) => position.tradingDay).sort();
  const candidates = source.positions.filter(
    (p) => p.tradingDay >= days[0] && p.tradingDay <= days[days.length - 1],
  );
  const matches = matchPositions(positions, candidates);
  if (matches.size < MIN_MATCHES || matches.size < candidates.length * MIN_MATCH_SHARE) return [];

  const ratio = median([...matches].map(([own, copied]) => own.contracts / copied.contracts));
  const feePerContract = median(
    positions.map(
      (p) => p.feesCents / p.contracts,
    ),
  );
  const matched = new Set(matches.values());

  return candidates
    .filter((candidate) => !matched.has(candidate))
    .flatMap((candidate) => {
      const contracts = Math.round(candidate.contracts * ratio);
      if (contracts === 0) return [];
      const scale = (cents: Cents) => Math.round((cents * contracts) / candidate.contracts);
      const gross = scale(
        candidate.trades.reduce((sum, trade) => sum + (trade.grossProfitCents ?? 0), 0),
      );
      const fees = Math.round(feePerContract * contracts);
      return [
        {
          ...candidate,
          netProfitCents: gross - fees,
          feesCents: fees,
          maeCents: candidate.maeCents === null ? null : scale(candidate.maeCents),
          mfeCents: candidate.mfeCents === null ? null : scale(candidate.mfeCents),
          contracts,
          peakStandard: Math.round(candidate.peakStandard * ratio),
          peakMicro: Math.round(candidate.peakMicro * ratio),
          borrowedFrom: source.account,
          estimatedTrade: true,
        },
      ];
    });
}

export interface BalanceCheck {
  /** Actual ending balance minus what the trades add up to. Zero when they agree. */
  unexplainedCents: Cents;
  /** Whether the one estimated trade was resized to match the ending balance. */
  adjusted: boolean;
  positions: Position[];
}

/**
 * Compares the trades with the account's real ending balance. If exactly one
 * trade is estimated and it's already close, it absorbs the difference.
 */
export function applyEndingBalance(
  positions: Position[],
  startingBalance: Cents,
  endingBalance: Cents,
): BalanceCheck {
  const total = positions.reduce((sum, position) => sum + position.netProfitCents, 0);
  const gap = endingBalance - startingBalance - total;
  const estimated = positions.filter((position) => position.estimatedTrade);
  const [only] = estimated;
  if (
    gap === 0 ||
    estimated.length !== 1 ||
    Math.abs(gap) > Math.abs(only.netProfitCents) * MAX_ADJUSTMENT
  ) {
    return { unexplainedCents: gap, adjusted: false, positions };
  }
  const net = only.netProfitCents + gap;
  const resized: Position = {
    ...only,
    netProfitCents: net,
    // The trade reached its own close, so its extremes can't fall short of it.
    maeCents: only.maeCents === null ? null : Math.max(only.maeCents, -net),
    mfeCents: only.mfeCents === null ? null : Math.max(only.mfeCents, net),
  };
  return {
    unexplainedCents: 0,
    adjusted: true,
    positions: positions.map((position) => (position === only ? resized : position)),
  };
}
