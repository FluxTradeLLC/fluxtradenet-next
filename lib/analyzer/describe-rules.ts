import { consistencyRequiredProfit } from "./engine";
import { formatMoney, formatWholeMoney, plural } from "./format";
import type { AccountRules } from "./rules";
import type { Cents } from "./types";

export interface RuleFact {
  name: string;
  value: string;
  detail: string;
}

const money = (cents: Cents) => (cents % 100 === 0 ? formatWholeMoney(cents) : formatMoney(cents));

/** "5 PM New York time", for a rollover written as HH:MM. */
function rolloverTime({ time, timeZone }: AccountRules["sessionRollover"]): string {
  const [hour, minute] = time.split(":").map(Number);
  const clock = `${((hour + 11) % 12) + 1}${minute ? `:${String(minute).padStart(2, "0")}` : ""} ${hour < 12 ? "AM" : "PM"}`;
  return `${clock} ${timeZone.split("/").at(-1)!.replaceAll("_", " ")} time`;
}

export const DAILY_BREACH: Record<NonNullable<AccountRules["dailyLossLimit"]>["onBreach"], string> = {
  fail: "Breaking it fails the account.",
  pause: "Breaking it stops trading for the day, but doesn't fail the account.",
  failBelowStart:
    "Breaking it stops trading for the day. If that leaves the account below its starting balance, it fails.",
};

/** "at most 50%" or "below 50%", for a best day's share of the total. */
export const bestDayLimit = ({ maxBestDayPercent, formula }: NonNullable<AccountRules["consistency"]>) =>
  `${formula === "bestDayBelowTotalProfit" ? "below" : "at most"} ${maxBestDayPercent}%`;

export const DRAWDOWN_NAMES: Record<AccountRules["drawdown"]["type"], string> = {
  static: "fixed",
  endOfDayTrailing: "trailing each day's close",
  intradayTrailing: "trailing your highest open profit",
};

/** Every rule in the file, in plain English. */
export function describeRules(rules: AccountRules): RuleFact[] {
  const { startingBalance: start, drawdown, dailyLossLimit: daily, consistency, maxContracts, timeLimit } = rules;
  const touch = rules.breachWhen === "atOrBelow" ? "Reaching the limit exactly breaks it." : "Only going past the limit breaks it.";
  return [
    { name: "Starting balance", value: money(start), detail: "The balance the evaluation begins with." },
    {
      name: "Profit target",
      value: money(rules.profitTarget),
      detail: `A closing balance of ${money(start + rules.profitTarget)} or more${rules.passChecked === "dayEnd" ? ", checked after the trading day ends" : ""}.`,
    },
    {
      name: "Maximum drawdown",
      value: `${money(drawdown.amount)}, ${DRAWDOWN_NAMES[drawdown.type]}`,
      detail: `${drawdown.includesUnrealized ? "Open losses count, not only closed ones." : "Only closed trades count."} ${touch}`,
    },
    {
      name: "Daily loss limit",
      value: daily ? money(daily.amount) : "None",
      detail: daily
        ? `Measured from the balance at the start of the trading day. ${daily.includesUnrealized ? "Open losses count." : "Only closed trades count."} ${DAILY_BREACH[daily.onBreach]}`
        : "This account has no separate limit for one day.",
    },
    {
      name: "Consistency",
      value: consistency ? `Best day ${bestDayLimit(consistency)} of total profit` : "None",
      detail: consistency
        ? "Holds back a pass until it's met. It doesn't fail the account."
        : "One large day can't hold back a pass.",
    },
    {
      name: "Minimum trading days",
      value: rules.minTradingDays > 0 ? String(rules.minTradingDays) : "None",
      detail:
        rules.minTradingDays > 0
          ? "Days with at least one trade."
          : consistency
            ? "There is no set minimum, but the consistency rule can't be met in one day."
            : "You can pass on the first day.",
    },
    {
      name: "Maximum contracts",
      value: maxContracts
        ? maxContracts.microsOnly
          ? `${maxContracts.limit * maxContracts.microsPerStandard} micro, no standard`
          : maxContracts.microsPerStandard === 1
          ? plural(maxContracts.limit, "contract")
          : `${maxContracts.limit} standard or ${maxContracts.limit * maxContracts.microsPerStandard} micro`
        : "None",
      detail: maxContracts
        ? maxContracts.onBreach === "fail"
          ? "Going over it fails the account."
          : "The analyzer flags trades over it, but doesn't fail the account for them."
        : "This account has no limit on size.",
    },
    {
      name: "Time limit",
      value: timeLimit ? plural(timeLimit.days, timeLimit.unit === "calendar" ? "calendar day" : "weekday") : "None",
      detail: timeLimit ? "We count from your first trade. If the firm counts from the purchase, you have less time." : "You can take as long as you need.",
    },
    {
      name: "Next trading day starts",
      value: rolloverTime(rules.sessionRollover),
      detail: "Trades closed after this belong to the next trading day.",
    },
  ];
}

export interface RuleExample {
  title: string;
  text: string;
}

/** Worked examples using this account's own numbers. */
export function ruleExamples(rules: AccountRules): RuleExample[] {
  const { startingBalance: start, drawdown, dailyLossLimit: daily, consistency } = rules;
  const { amount, floorStopsAt } = drawdown;
  const firstFloor = start - amount;
  const high = start + amount / 2;
  const floorAt = (peak: Cents) => Math.min(peak - amount, floorStopsAt ?? Infinity);
  const stop = floorStopsAt === null ? "" : ` The floor stops rising at ${money(floorStopsAt)}.`;

  const examples: RuleExample[] = [
    {
      title: "How the drawdown floor moves",
      text: {
        static: `The floor is ${money(firstFloor)}, and it never moves, however much you make first.`,
        endOfDayTrailing:
          `The floor starts at ${money(firstFloor)}. If you end a day at ${money(high)}, it rises to ${money(floorAt(high))} for the next day. ` +
          `Profit you had open during the day doesn't move it, and it never comes back down.${stop}`,
        intradayTrailing:
          `The floor starts at ${money(firstFloor)}. If an open trade takes the account to ${money(high)}, the floor rises to ${money(floorAt(high))} at that moment. ` +
          `It stays there even if the trade closes back at ${money(start)}, which would leave ${money(start - floorAt(high))} of room instead of ${money(amount)}.${stop}`,
      }[drawdown.type],
    },
  ];
  if (daily) {
    examples.push({
      title: "What the daily limit allows",
      text:
        `On a day that starts at ${money(start)}, the limit is ${money(start - daily.amount)}. ` +
        (daily.amount < amount
          ? `The daily limit is smaller than the drawdown, so on a fresh account you reach it first.`
          : `The drawdown is no larger than that, so on a fresh account it is the limit that matters.`),
    });
  }
  if (consistency) {
    const share = (rules.profitTarget * consistency.maxBestDayPercent) / 100;
    const below = consistency.formula === "bestDayBelowTotalProfit";
    const bigDay = rules.profitTarget / 2;
    examples.push({
      title: "What consistency asks for",
      text:
        `To pass right at the ${money(rules.profitTarget)} target, your best day ${below ? `has to be below ${money(Math.ceil(share))}` : `can be at most ${money(Math.floor(share))}`}. ` +
        `A best day of ${money(bigDay)} would need ${money(Math.max(consistencyRequiredProfit(bigDay, consistency), rules.profitTarget))} in total profit.`,
    });
  }
  return examples;
}
