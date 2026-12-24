import type { Position } from "./positions";
import type { AccountRules } from "./rules";
import type { Cents } from "./types";

/**
 * The export doesn't say whether a trade's best or worst point came first.
 * - pessimistic: best, then worst, then close
 * - optimistic: worst, then best, then close
 */
export type PathCase = "pessimistic" | "optimistic";

export type BrokenRule = "drawdown" | "dailyLoss" | "maxContracts" | "timeLimit";
export type PendingRule = "profitTarget" | "minTradingDays" | "consistency";

export interface Step {
  position: Position;
  tradingDay: string;
  /** closed: normal. flattened: closed by the daily limit. skipped: day was paused. */
  action: "closed" | "flattened" | "skipped";
  balanceCents: Cents;
  /** Highest value the floor has followed. */
  peakCents: Cents;
  floorCents: Cents;
  /** Balance minus floor. */
  cushionCents: Cents;
  dayProfitCents: Cents;
  totalProfitCents: Cents;
  /** Can be negative or over 100. */
  targetPercent: number;
  /** What still stood between the account and a pass after this trade. */
  pending: PendingRule[];
}

export interface Failure {
  rule: BrokenRule;
  position: Position;
  tradingDay: string;
  /** When in the trade the rule broke. */
  moment: "entry" | "worstPoint" | "close";
  /** Account value at that moment. The trade may have passed the limit before it. */
  valueCents: Cents;
  /** The account value that had to hold. Null for rules that aren't about money. */
  limitCents: Cents | null;
  floorCents: Cents;
  peakCents: Cents;
  dayProfitCents: Cents;
}

export interface CaseResult {
  status: "passed" | "failed" | "unfinished";
  steps: Step[];
  failure: Failure | null;
  passedOn: { position: Position; tradingDay: string } | null;
  /** What still stood between the account and a pass. Empty unless unfinished. */
  pending: PendingRule[];
  /** Profit the consistency rule requires for the best day so far. */
  consistencyRequiredCents: Cents | null;
  bestDayCents: Cents;
  tradingDays: number;
  oversized: Position[];
  /** Trades whose open profit or loss mattered but wasn't in the export. */
  unverified: Position[];
  /** Trades whose MAE and MFE were borrowed from a copied account and mattered. */
  estimated: Position[];
  /** Merged trades with an approximate MAE and MFE that mattered. */
  approximate: Position[];
}

export interface Evaluation {
  /**
   * uncertain: the two cases disagree.
   * unverifiable: no failure on closed trades, but missing MAE/MFE could hide one.
   */
  verdict: "passed" | "failed" | "unfinished" | "uncertain" | "unverifiable";
  explanation: string;
  pessimistic: CaseResult;
  optimistic: CaseResult;
  /** Whether both cases stopped at the same trade for the same reason. */
  sameStoppingPoint: boolean;
  /** Whether the verdict relies on MAE and MFE borrowed from a copied account. */
  estimated: boolean;
}

/** Total profit needed for `bestDay` to be within the consistency limit. */
export function consistencyRequiredProfit(
  bestDay: Cents,
  { maxBestDayPercent, formula }: Pick<NonNullable<AccountRules["consistency"]>, "maxBestDayPercent" | "formula">,
): Cents {
  // Scaled so that percentages such as 33.33 stay exact.
  const scaled = Math.round(maxBestDayPercent * 10_000);
  const total = (bestDay * 1_000_000) / scaled;
  return formula === "bestDayBelowTotalProfit" && bestDay > 0 ? Math.floor(total) + 1 : Math.ceil(total);
}

function daysElapsed(first: string, current: string, unit: "calendar" | "weekday"): number {
  const day = 24 * 60 * 60 * 1000;
  const start = Date.parse(first);
  const end = Date.parse(current);
  if (unit === "calendar") return Math.round((end - start) / day) + 1;
  let count = 0;
  for (let ms = start; ms <= end; ms += day) {
    const weekday = new Date(ms).getUTCDay();
    if (weekday !== 0 && weekday !== 6) count++;
  }
  return count;
}

export interface TradingDay {
  tradingDay: string;
  /** Days since the first one, counting it, in the unit of the rules' time limit. */
  elapsed: number;
  /** In exit order. Empty if nothing was traded. */
  positions: Position[];
}

/** Runs one account through one case, stopping at the first failure or pass. */
export function runCase(positions: Position[], rules: AccountRules, path: PathCase): CaseResult {
  const days: TradingDay[] = [];
  for (const position of positions) {
    const { tradingDay } = position;
    if (days.at(-1)?.tradingDay === tradingDay) days.at(-1)!.positions.push(position);
    else {
      const elapsed = rules.timeLimit
        ? daysElapsed(positions[0].tradingDay, tradingDay, rules.timeLimit.unit)
        : 0;
      days.push({ tradingDay, elapsed, positions: [position] });
    }
  }
  return runDays(days, rules, path, true);
}

/**
 * The engine itself. Without `detail` it leaves out the steps and the lists of
 * trades, which the simulations don't need.
 */
export function runDays(
  days: Iterable<TradingDay>,
  rules: AccountRules,
  path: PathCase,
  detail: boolean,
): CaseResult {
  const { startingBalance: start, drawdown, dailyLossLimit: daily, consistency } = rules;
  const breaks = (value: Cents, limit: Cents) =>
    rules.breachWhen === "atOrBelow" ? value <= limit : value < limit;
  const usesOpenProfit = drawdown.includesUnrealized || (daily?.includesUnrealized ?? false);

  let balance = start;
  let peak = start;
  let dayStart = start;
  let paused = false;
  let traded = false;
  let overTime = false;
  let bestClosedDay = 0;
  let tradingDays = 0;

  const result: CaseResult = {
    status: "unfinished",
    steps: [],
    failure: null,
    passedOn: null,
    pending: [],
    consistencyRequiredCents: null,
    bestDayCents: 0,
    tradingDays: 0,
    oversized: [],
    unverified: [],
    estimated: [],
    approximate: [],
  };

  const floor = () => {
    const trailing = peak - drawdown.amount;
    return drawdown.floorStopsAt === null ? trailing : Math.min(trailing, drawdown.floorStopsAt);
  };
  const bestDay = () => Math.max(bestClosedDay, balance - dayStart, 0);
  const required = () =>
    consistency ? consistencyRequiredProfit(bestDay(), consistency) : null;
  const pending = (): PendingRule[] => {
    const profit = balance - start;
    const waiting: PendingRule[] = [];
    if (profit < rules.profitTarget) waiting.push("profitTarget");
    if (tradingDays < rules.minTradingDays) waiting.push("minTradingDays");
    if (profit < (required() ?? 0)) waiting.push("consistency");
    return waiting;
  };
  const finish = (): CaseResult => ({
    ...result,
    pending: result.status === "unfinished" ? pending() : [],
    consistencyRequiredCents: required(),
    bestDayCents: bestDay(),
    tradingDays,
  });

  /** Takes one trade. Returns the result once the account fails or passes. */
  const take = (position: Position, tradingDay: string): CaseResult | null => {
    const fail = (
      rule: BrokenRule,
      moment: Failure["moment"],
      valueCents: Cents,
      limitCents: Cents | null,
    ): CaseResult => {
      result.status = "failed";
      result.failure = {
        rule,
        position,
        tradingDay,
        moment,
        valueCents,
        limitCents,
        floorCents: floor(),
        peakCents: peak,
        dayProfitCents: valueCents - dayStart,
      };
      return finish();
    };
    const record = (action: Step["action"]) => {
      if (!detail) return;
      result.steps.push({
        position,
        tradingDay,
        action,
        balanceCents: balance,
        peakCents: peak,
        floorCents: floor(),
        cushionCents: balance - floor(),
        dayProfitCents: balance - dayStart,
        totalProfitCents: balance - start,
        targetPercent: ((balance - start) / rules.profitTarget) * 100,
        pending: pending(),
      });
    };

    if (overTime) return fail("timeLimit", "entry", balance, null);
    if (paused) {
      record("skipped");
      return null;
    }
    if (!traded) tradingDays++;
    traded = true;

    if (rules.maxContracts) {
      const { limit, microsPerStandard, microsOnly, onBreach } = rules.maxContracts;
      const size = position.peakStandard * microsPerStandard + position.peakMicro;
      if (size > limit * microsPerStandard || (microsOnly && position.peakStandard > 0)) {
        if (detail) result.oversized.push(position);
        if (onBreach === "fail") return fail("maxContracts", "entry", balance, null);
      }
    }

    const { maeCents: mae, mfeCents: mfe } = position;
    if (detail && usesOpenProfit) {
      if (mae === null || (mfe === null && drawdown.type === "intradayTrailing")) result.unverified.push(position);
      else {
        if (position.borrowedFrom) result.estimated.push(position);
        if (position.approximate) result.approximate.push(position);
      }
    }

    /** Which rule breaks first as the account falls to `value`, if any does. */
    const firstBreach = (value: Cents, closed: boolean): "drawdown" | "dailyLoss" | null => {
      const floorBroken =
        (closed || drawdown.includesUnrealized) && breaks(value, floor()) ? floor() : null;
      const dailyLimit = daily ? dayStart - daily.amount : 0;
      const dailyBroken =
        daily && (closed || daily.includesUnrealized) && breaks(value, dailyLimit)
          ? dailyLimit
          : null;
      if (dailyBroken === null) return floorBroken === null ? null : "drawdown";
      // Falling from above, the higher limit is reached first. A tie is a failure.
      return floorBroken !== null && floorBroken >= dailyBroken ? "drawdown" : "dailyLoss";
    };

    const rise = () => {
      if (mfe !== null && drawdown.type === "intradayTrailing") peak = Math.max(peak, balance + mfe);
    };
    const checkFall = (value: Cents, moment: "worstPoint" | "close"): CaseResult | "flattened" | null => {
      const breach = firstBreach(value, moment === "close");
      if (breach === "drawdown") return fail("drawdown", moment, value, floor());
      if (breach === "dailyLoss") {
        const limit = dayStart - daily!.amount;
        const left = daily!.includesUnrealized ? limit : value;
        if (daily!.onBreach === "fail" || (daily!.onBreach === "failBelowStart" && left < start)) {
          return fail("dailyLoss", moment, value, limit);
        }
        paused = true;
        // A limit that watches open losses closes the trade there and then.
        if (daily!.includesUnrealized) {
          balance = limit;
          return "flattened";
        }
      }
      return null;
    };

    let outcome: CaseResult | "flattened" | null = null;
    if (path === "pessimistic") rise();
    if (mae !== null) outcome = checkFall(balance - mae, "worstPoint");
    if (outcome === null) {
      if (path === "optimistic") rise();
      const closing = balance + position.netProfitCents;
      outcome = checkFall(closing, "close");
      if (outcome === null) balance = closing;
    }
    if (outcome !== null && outcome !== "flattened") return outcome;

    if (drawdown.type === "intradayTrailing") peak = Math.max(peak, balance);
    record(outcome === "flattened" ? "flattened" : "closed");

    return rules.passChecked === "dayEnd" ? null : pass(position, tradingDay);
  };

  /** The result, if nothing stands between the account and a pass. */
  const pass = (position: Position, tradingDay: string): CaseResult | null => {
    if (pending().length > 0) return null;
    result.status = "passed";
    result.passedOn = { position, tradingDay };
    return finish();
  };

  for (const { tradingDay, elapsed, positions } of days) {
    // The previous day is over, so an end-of-day floor moves now.
    if (drawdown.type === "endOfDayTrailing") peak = Math.max(peak, balance);
    bestClosedDay = Math.max(bestClosedDay, balance - dayStart);
    dayStart = balance;
    paused = false;
    traded = false;
    overTime = rules.timeLimit !== null && elapsed > rules.timeLimit.days;
    for (const position of positions) {
      const done = take(position, tradingDay);
      if (done) return done;
    }
    if (rules.passChecked === "dayEnd" && positions.length > 0) {
      const done = pass(positions.at(-1)!, tradingDay);
      if (done) return done;
    }
  }
  return finish();
}

/** Runs both cases and combines them into one verdict. */
export function evaluate(positions: Position[], rules: AccountRules): Evaluation {
  if (positions.length === 0) throw new Error("There are no trades to evaluate.");
  const pessimistic = runCase(positions, rules, "pessimistic");
  const optimistic = runCase(positions, rules, "optimistic");
  const stop = (result: CaseResult) => result.failure ?? result.passedOn;
  const sameStoppingPoint =
    pessimistic.status === optimistic.status &&
    stop(pessimistic)?.position === stop(optimistic)?.position &&
    pessimistic.failure?.rule === optimistic.failure?.rule;

  let verdict: Evaluation["verdict"];
  let explanation: string;
  if (pessimistic.status !== optimistic.status) {
    verdict = "uncertain";
    explanation =
      "The export doesn't show whether each trade reached its best or worst point first, and here it matters. " +
      `If the best point came first, the account ${describe(pessimistic)}. ` +
      `If the worst point came first, it ${describe(optimistic)}.`;
  } else if (pessimistic.status !== "failed" && pessimistic.unverified.length > 0) {
    verdict = "unverifiable";
    explanation =
      `On closed trades alone, the account ${describe(pessimistic)}. ` +
      `But ${pessimistic.unverified.length} of its trades have no usable MAE or MFE, so intraday drawdown can't be verified.`;
  } else {
    verdict = pessimistic.status;
    explanation = sameStoppingPoint
      ? `The account ${describe(pessimistic)}.`
      : `The account ${pessimistic.status} either way, but the exact point depends on price order. ` +
        `If each best point came first, it ${describe(pessimistic)}. If each worst point came first, it ${describe(optimistic)}.`;
    if (verdict === "failed" && pessimistic.unverified.length > 0) {
      explanation += " Some trades have no usable MAE or MFE, so it may have failed sooner.";
    }
  }
  const borrowed = [...pessimistic.estimated, ...optimistic.estimated];
  if (borrowed.length > 0) {
    const accounts = [...new Set(borrowed.map((position) => position.borrowedFrom))];
    explanation += ` This is estimated: MAE and MFE came from the copied trades in ${accounts.join(" and ")}.`;
  }
  return {
    verdict,
    explanation,
    pessimistic,
    optimistic,
    sameStoppingPoint,
    estimated: borrowed.length > 0,
  };
}

const RULE_NAMES: Record<BrokenRule, string> = {
  drawdown: "maximum drawdown",
  dailyLoss: "daily loss limit",
  maxContracts: "maximum contracts",
  timeLimit: "time limit",
};
const PENDING_NAMES: Record<PendingRule, string> = {
  profitTarget: "profit target",
  minTradingDays: "minimum trading days",
  consistency: "consistency rule",
};

function describe(result: CaseResult): string {
  const label = (position: Position) => {
    if (position.estimatedTrade) return "a trade estimated from the copied account";
    const numbers = position.trades.map((trade) => trade.tradeNumber || `line ${trade.line}`);
    return `${numbers.length > 1 ? "trades" : "trade"} ${numbers.join(", ")}`;
  };
  if (result.failure) {
    const { rule, position, tradingDay } = result.failure;
    return `failed the ${RULE_NAMES[rule]} on ${tradingDay} (${label(position)})`;
  }
  if (result.passedOn) {
    return `passed on ${result.passedOn.tradingDay} (${label(result.passedOn.position)})`;
  }
  return `neither passed nor failed; still to meet: ${result.pending.map((rule) => PENDING_NAMES[rule]).join(", ")}`;
}
