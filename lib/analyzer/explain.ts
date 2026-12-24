import { bestDayLimit } from "./describe-rules";
import type { CaseResult, Step } from "./engine";
import { formatDay, formatMoney, plural } from "./format";
import type { Position } from "./positions";
import type { AccountRules } from "./rules";

export interface Decision {
  /** The trade that decided the result, or null if nothing has yet. */
  position: Position | null;
  /** One sentence for each step of the working. */
  steps: string[];
}

/** Explains one case with its real numbers, step by step. */
export function explainDecision(result: CaseResult, rules: AccountRules): Decision {
  if (result.failure) return explainFailure(result, rules);
  if (result.passedOn) return explainPass(result, rules);
  return { position: null, steps: whatIsLeft(result, rules) };
}

const drawdownAmount = (rules: AccountRules) => formatMoney(rules.drawdown.amount);

function explainFailure(result: CaseResult, rules: AccountRules): Decision {
  const failure = result.failure!;
  const { position, rule, moment, valueCents, limitCents, floorCents, peakCents, dayProfitCents } = failure;
  const before = result.steps.at(-1);
  const balance = before?.balanceCents ?? rules.startingBalance;
  const steps = [`Before this trade, the balance was ${formatMoney(balance)}.`];

  if (rule === "timeLimit") {
    const { days, unit } = rules.timeLimit!;
    steps.push(
      `The evaluation allows ${plural(days, unit === "weekday" ? "weekday" : "calendar day")}, counted from the first trade.`,
      `This trade closed on ${formatDay(position.tradingDay)}, after the time ran out and before the account had passed.`,
    );
    return { position, steps };
  }
  if (rule === "maxContracts") {
    const { limit, microsPerStandard } = rules.maxContracts!;
    const held = [
      position.peakStandard > 0 ? plural(position.peakStandard, "standard contract") : "",
      position.peakMicro > 0 ? plural(position.peakMicro, "micro contract") : "",
    ].filter(Boolean);
    steps.push(
      `The most this account may hold is ${plural(limit, "standard contract")}, with ${plural(microsPerStandard, "micro")} counting as one.`,
      `This trade held ${held.join(" and ")} at once, which is over the limit.`,
    );
    return { position, steps };
  }

  if (rule === "drawdown") steps.push(...explainFloor(floorCents, peakCents, before, rules));
  else {
    const dayStart = valueCents - dayProfitCents;
    steps.push(
      `The day started at ${formatMoney(dayStart)}. The firm allows a loss of ${formatMoney(rules.dailyLossLimit!.amount)} in one day, so the limit for the day was ${formatMoney(limitCents!)}.`,
    );
  }

  const name = rule === "drawdown" ? "floor" : "limit";
  steps.push(
    moment === "close"
      ? `The trade closed with a result of ${formatMoney(position.netProfitCents)}, which took the balance to ${formatMoney(valueCents)}.`
      : `At its worst point the trade was down ${formatMoney(position.maeCents ?? 0)}, which took the account to ${formatMoney(valueCents)}.`,
  );
  const past = limitCents! - valueCents;
  const broken = rule === "drawdown" ? "maximum drawdown" : "daily loss";
  steps.push(
    past === 0
      ? `That is exactly at the ${name}. Touching it counts, so the ${broken} rule was broken.`
      : `That is ${formatMoney(past)} below the ${name}, so the ${broken} rule was broken.`,
  );
  return { position, steps };
}

function explainFloor(
  floor: number,
  peak: number,
  before: Step | undefined,
  rules: AccountRules,
): string[] {
  const { type, floorStopsAt } = rules.drawdown;
  if (type === "static") {
    return [`The floor is fixed ${drawdownAmount(rules)} below the starting balance, at ${formatMoney(floor)}.`];
  }
  const steps: string[] = [];
  if (type === "endOfDayTrailing") {
    steps.push(`The highest balance at the end of any earlier day, or at the start, was ${formatMoney(peak)}.`);
  } else if (peak > (before?.peakCents ?? rules.startingBalance)) {
    steps.push(`While this trade was open, its profit lifted the account to ${formatMoney(peak)}, its highest value so far.`);
  } else {
    steps.push(`The highest value the account had reached, open profit included, was ${formatMoney(peak)}.`);
  }
  steps.push(
    floorStopsAt !== null && peak - rules.drawdown.amount > floorStopsAt
      ? `The floor follows ${drawdownAmount(rules)} below that, but stops rising at ${formatMoney(floorStopsAt)}. So the floor was ${formatMoney(floor)}.`
      : `The floor follows ${drawdownAmount(rules)} below that, so it was ${formatMoney(floor)}.`,
  );
  return steps;
}

function explainPass(result: CaseResult, rules: AccountRules): Decision {
  const { position } = result.passedOn!;
  const last = result.steps[result.steps.length - 1];
  const before = result.steps.at(-2)?.balanceCents ?? rules.startingBalance;
  const steps = [
    `Before this trade, the balance was ${formatMoney(before)}.`,
    `It closed with a result of ${formatMoney(position.netProfitCents)}, which took the balance to ${formatMoney(last.balanceCents)}.`,
    `That is a total profit of ${formatMoney(last.totalProfitCents)}. The target is ${formatMoney(rules.profitTarget)}.`,
  ];
  if (rules.minTradingDays > 0) {
    steps.push(`The account had traded on ${plural(result.tradingDays, "day")}. The minimum is ${rules.minTradingDays}.`);
  }
  if (rules.consistency) steps.push(consistencySentence(result, rules, last.totalProfitCents));
  steps.push("Every requirement was met, and no limit had been broken, so the account passed.");
  return { position, steps };
}

function consistencySentence(result: CaseResult, rules: AccountRules, profit: number): string {
  return (
    `The best day made ${formatMoney(result.bestDayCents)}. For that to be ${bestDayLimit(rules.consistency!)} of the total, ` +
    `the total has to be at least ${formatMoney(result.consistencyRequiredCents ?? 0)}. It was ${formatMoney(profit)}.`
  );
}

function whatIsLeft(result: CaseResult, rules: AccountRules): string[] {
  const last = result.steps.at(-1);
  const profit = last?.totalProfitCents ?? 0;
  const steps = [
    `After the last trade, the balance was ${formatMoney(last?.balanceCents ?? rules.startingBalance)}, a total profit of ${formatMoney(profit)}.`,
    "No limit had been broken, so the account was still open.",
  ];
  if (result.pending.includes("profitTarget")) {
    steps.push(`It needed ${formatMoney(rules.profitTarget - profit)} more to reach the ${formatMoney(rules.profitTarget)} target.`);
  }
  if (result.pending.includes("minTradingDays")) {
    steps.push(`It had traded on ${plural(result.tradingDays, "day")}, and the minimum is ${rules.minTradingDays}.`);
  }
  if (result.pending.includes("consistency")) steps.push(consistencySentence(result, rules, profit));
  return steps;
}
