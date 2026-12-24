import { borrowExcursions, rankCopySources, type CopySource, type CopySourceMatch } from "./borrow";
import { combineTrades } from "./combine";
import { evaluate, type Evaluation } from "./engine";
import { applyEndingBalance, findMissingTrades } from "./missing";
import { parseNinjaTraderCsv } from "./parse";
import { mergePositions, type Position } from "./positions";
import type { AccountRules } from "./rules";
import { assignTimes } from "./time";
import type {
  AccountSummary,
  Cents,
  ExcursionQuality,
  ParseAnswers,
  ParsedTrade,
  ParseQuestion,
  ParseWarning,
  SkippedRow,
} from "./types";

export interface UploadedFile {
  name: string;
  text: string;
}

export interface LoadedFiles {
  trades: ParsedTrade[];
  accounts: AccountSummary[];
  /** Files that couldn't be read at all. */
  errors: { file: string; message: string }[];
  skipped: (SkippedRow & { file: string })[];
  warnings: (ParseWarning & { file: string })[];
  questions: ParseQuestion[];
  dateOrderAssumed: boolean;
  /** Trades found in more than one file. */
  duplicates: number;
}

const worse: ExcursionQuality[] = ["ok", "partial", "placeholder", "missing"];

/** Parses every file and joins them. */
export function loadFiles(files: UploadedFile[], answers: ParseAnswers): LoadedFiles {
  const loaded: LoadedFiles = {
    trades: [],
    accounts: [],
    errors: [],
    skipped: [],
    warnings: [],
    questions: [],
    dateOrderAssumed: false,
    duplicates: 0,
  };
  const sets: ParsedTrade[][] = [];
  const quality = new Map<string, ExcursionQuality>();
  const questions = new Map<string, ParseQuestion>();
  const unknownContracts = new Set<string>();

  for (const { name: file, text } of files) {
    const result = parseNinjaTraderCsv(text, answers);
    if (!result.ok) {
      loaded.errors.push({ file, message: result.error });
      continue;
    }
    sets.push(result.trades);
    loaded.skipped.push(...result.skipped.map((row) => ({ ...row, file })));
    loaded.warnings.push(...result.warnings.map((warning) => ({ ...warning, file })));
    for (const question of result.questions) {
      if (question.kind === "pointValue") question.instruments.forEach((i) => unknownContracts.add(i));
      else questions.set(question.kind, question);
    }
    for (const { account, excursions } of result.accounts) {
      const known = quality.get(account) ?? "ok";
      if (worse.indexOf(excursions) >= worse.indexOf(known)) quality.set(account, excursions);
    }
  }

  const { trades, duplicates } = combineTrades(sets);
  const counts = new Map<string, number>();
  for (const { account } of trades) counts.set(account, (counts.get(account) ?? 0) + 1);
  if (unknownContracts.size > 0) {
    questions.set("pointValue", { kind: "pointValue", instruments: [...unknownContracts] });
  }
  return {
    ...loaded,
    trades,
    duplicates,
    questions: [...questions.values()],
    dateOrderAssumed: loaded.warnings.some((warning) => warning.code === "dateOrderAssumed"),
    accounts: [...counts].map(([account, tradeCount]) => ({
      account,
      tradeCount,
      excursions: quality.get(account) ?? "missing",
    })),
  };
}

export interface AnalyzeOptions {
  account: string;
  timeZone: string;
  rules: AccountRules;
  /** The account a trade copier followed, or null if there was no copier. */
  copiedFrom: string | null;
  /** Keys of missing trades the user says did not happen. See `missingKey`. */
  rejectedMissing: ReadonlySet<string>;
  endingBalanceCents: Cents | null;
}

export interface Analysis {
  evaluation: Evaluation;
  /** What was evaluated, estimated trades included. */
  positions: Position[];
  /** Trades the copied account made that the export lacks, before confirmation. */
  missing: Position[];
  /** How many of the account's own trades got borrowed MAE and MFE, by account. */
  borrowed: { account: string; count: number }[];
  /** Whether the ending balance resized the estimated trade. */
  adjustedToBalance: boolean;
  /** Null when the user gave no ending balance. */
  unexplainedCents: Cents | null;
}

/** Identifies a missing trade between runs. */
export const missingKey = (position: Position) => `${position.entryMs}-${position.exitMs}-${position.direction}`;

function positionsByAccount(trades: ParsedTrade[], timeZone: string, rules: AccountRules) {
  return (account: string): CopySource => ({
    account,
    positions: mergePositions(
      assignTimes(
        trades.filter((trade) => trade.account === account),
        timeZone,
        rules.sessionRollover,
      ),
    ),
  });
}

/** Other accounts that `account` may have been copied from, best match first. */
export function suggestCopySources(
  trades: ParsedTrade[],
  { account, timeZone, rules }: Pick<AnalyzeOptions, "account" | "timeZone" | "rules">,
): CopySourceMatch[] {
  const load = positionsByAccount(trades, timeZone, rules);
  const accounts = [...new Set(trades.map((trade) => trade.account))];
  // Every trade counts here, so an account with its own MAE and MFE still ranks.
  const own = load(account).positions.map((p) => ({ ...p, maeCents: null, mfeCents: null }));
  return rankCopySources(own, accounts.filter((other) => other !== account).map(load));
}

/** Runs one account against one rule file. Needs every parser question answered. */
export function analyze(trades: ParsedTrade[], options: AnalyzeOptions): Analysis {
  const { account, timeZone, rules, copiedFrom, rejectedMissing, endingBalanceCents } = options;
  const load = positionsByAccount(trades, timeZone, rules);
  let positions = load(account).positions;
  let missing: Position[] = [];

  if (copiedFrom && copiedFrom !== account) {
    const leader = load(copiedFrom);
    missing = findMissingTrades(positions, leader);
    // Copiers add short trades the copied account never made. Accounts that
    // followed it too may have them, so they fill in what it can't.
    const others = suggestCopySources(trades, options)
      .filter((match) => match.account !== copiedFrom)
      .sort((a, b) => b.matched - a.matched)
      .map((match) => load(match.account));
    const confirmed = missing.filter((position) => !rejectedMissing.has(missingKey(position)));
    positions = [...borrowExcursions(positions, [leader, ...others]), ...confirmed].sort(
      (a, b) => a.exitMs - b.exitMs || a.entryMs - b.entryMs,
    );
  }

  const check =
    endingBalanceCents === null
      ? null
      : applyEndingBalance(positions, rules.startingBalance, endingBalanceCents);
  if (check) positions = check.positions;

  const counts = new Map<string, number>();
  for (const { borrowedFrom, estimatedTrade } of positions) {
    if (borrowedFrom && !estimatedTrade) counts.set(borrowedFrom, (counts.get(borrowedFrom) ?? 0) + 1);
  }
  return {
    evaluation: evaluate(positions, rules),
    positions,
    missing,
    borrowed: [...counts].map(([name, count]) => ({ account: name, count })),
    adjustedToBalance: check?.adjusted ?? false,
    unexplainedCents: check?.unexplainedCents ?? null,
  };
}
