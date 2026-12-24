import type { ContractSpec } from "./types";

/**
 * Used to cross-check the Profit column against prices, and to convert exports
 * shown in points or ticks. Any other instrument prompts the user instead.
 */
export const CONTRACTS: Record<string, ContractSpec> = {
  ES: { pointValue: 50, tickSize: 0.25 },
  MES: { pointValue: 5, tickSize: 0.25 },
  NQ: { pointValue: 20, tickSize: 0.25 },
  MNQ: { pointValue: 2, tickSize: 0.25 },
  YM: { pointValue: 5, tickSize: 1 },
  MYM: { pointValue: 0.5, tickSize: 1 },
  RTY: { pointValue: 50, tickSize: 0.1 },
  M2K: { pointValue: 5, tickSize: 0.1 },
  CL: { pointValue: 1000, tickSize: 0.01 },
  MCL: { pointValue: 100, tickSize: 0.01 },
  GC: { pointValue: 100, tickSize: 0.1 },
  MGC: { pointValue: 10, tickSize: 0.1 },
};

/** "MNQ 12-26" and "MNQ JUN26" both have the root "MNQ". */
export function rootSymbol(instrument: string): string {
  return instrument.trim().split(/\s+/)[0].toUpperCase();
}

const MICROS = new Set(["MES", "MNQ", "MYM", "M2K", "MCL", "MGC", "SIL"]);

export function isMicro(root: string): boolean {
  return MICROS.has(root);
}
