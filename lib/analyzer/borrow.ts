import type { Position } from "./positions";
import type { Cents } from "./types";

/** How far apart a copied trade's entry or exit may be from the original's. */
export const MATCH_TOLERANCE_MS = 3000;

/** Another account in the same upload that a trade copier may have followed. */
export interface CopySource {
  account: string;
  positions: Position[];
}

export interface CopySourceMatch {
  account: string;
  /** Positions this account could supply MAE and MFE for. */
  matched: number;
  /** How many of those were the same size. The copied account often scores highest. */
  sameSize: number;
}

const needsExcursions = (p: Position) => p.maeCents === null || p.mfeCents === null;
const hasExcursions = (p: Position) => !needsExcursions(p);

/** Pairs positions one to one, closest in time first. */
export function matchPositions(targets: Position[], sources: Position[]): Map<Position, Position> {
  const pairs: { target: Position; source: Position; distance: number }[] = [];
  for (const target of targets) {
    if (target.direction === null || target.instruments.length !== 1) continue;
    for (const source of sources) {
      const entry = Math.abs(source.entryMs - target.entryMs);
      const exit = Math.abs(source.exitMs - target.exitMs);
      if (
        source.direction === target.direction &&
        source.instruments.length === 1 &&
        source.instruments[0] === target.instruments[0] &&
        entry <= MATCH_TOLERANCE_MS &&
        exit <= MATCH_TOLERANCE_MS
      ) {
        pairs.push({ target, source, distance: entry + exit });
      }
    }
  }
  pairs.sort((a, b) => a.distance - b.distance);

  const matches = new Map<Position, Position>();
  const used = new Set<Position>();
  for (const { target, source } of pairs) {
    if (matches.has(target) || used.has(source)) continue;
    matches.set(target, source);
    used.add(source);
  }
  return matches;
}

/** Ranks accounts the user could borrow from, best first. Omits those with no match. */
export function rankCopySources(positions: Position[], sources: CopySource[]): CopySourceMatch[] {
  const targets = positions.filter(needsExcursions);
  return sources
    .map(({ account, positions: candidates }) => {
      const matches = [...matchPositions(targets, candidates.filter(hasExcursions))];
      return {
        account,
        matched: matches.length,
        sameSize: matches.filter(([target, source]) => target.contracts === source.contracts).length,
      };
    })
    .filter((match) => match.matched > 0)
    .sort((a, b) => b.sameSize - a.sameSize || b.matched - a.matched);
}

/**
 * Fills in missing MAE and MFE from the accounts the user chose, trying each in
 * order and scaling by contract count. The result is an estimate, because the
 * two accounts' fills differ slightly. Positions with no match stay unverified.
 */
export function borrowExcursions(positions: Position[], sources: CopySource[]): Position[] {
  const filled = new Map<Position, Position>();
  for (const { account, positions: candidates } of sources) {
    const targets = positions.filter((p) => needsExcursions(p) && !filled.has(p));
    for (const [target, source] of matchPositions(targets, candidates.filter(hasExcursions))) {
      const ratio = target.contracts / source.contracts;
      const gross = target.trades.reduce((sum, trade) => sum + (trade.grossProfitCents ?? 0), 0);
      const scale = (cents: Cents) => Math.round(cents * ratio);
      filled.set(target, {
        ...target,
        // The position's own close is a point it certainly reached.
        maeCents: Math.max(scale(source.maeCents!), -gross, 0),
        mfeCents: Math.max(scale(source.mfeCents!), gross, 0),
        approximate: target.approximate || source.approximate,
        borrowedFrom: account,
      });
    }
  }
  return positions.map((position) => filled.get(position) ?? position);
}
