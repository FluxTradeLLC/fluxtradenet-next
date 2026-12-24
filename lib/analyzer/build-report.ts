import { analyze, type Analysis } from "./analyze";
import { parseNumber, toCents } from "./number";
import type { AccountRules } from "./rules";
import type { AnalyzerState } from "./state";
import type { ParsedTrade } from "./types";

/** Null cents mean the field is empty or isn't a usable balance. */
export function readEndingBalance(text: string): { valid: boolean; cents: number | null } {
  if (text.trim() === "") return { valid: true, cents: null };
  const parsed = parseNumber(text);
  return parsed && parsed.value > 0 ? { valid: true, cents: toCents(parsed.value) } : { valid: false, cents: null };
}

export interface BuiltReport {
  analysis: Analysis;
  comparison: { rules: AccountRules; analysis: Analysis }[];
}

interface Options {
  account: string;
  timeZone: string;
  rules: AccountRules;
  /** Rules to compare with. Only those for the same account size are used. */
  compareWith: AccountRules[];
}

/** Works out a report from what the user entered. */
export function buildReport(trades: ParsedTrade[], state: AnalyzerState, options: Options): BuiltReport {
  const { account, timeZone, rules, compareWith } = options;
  const run = (candidate: AccountRules) =>
    analyze(trades, {
      account,
      timeZone,
      rules: candidate,
      copiedFrom: state.copied ? state.copiedFrom : null,
      rejectedMissing: state.rejectedMissing,
      endingBalanceCents: readEndingBalance(state.endingBalance).cents,
    });
  return {
    analysis: run(rules),
    comparison: compareWith
      .filter((candidate) => candidate.startingBalance === rules.startingBalance)
      .map((candidate) => ({ rules: candidate, analysis: run(candidate) })),
  };
}
