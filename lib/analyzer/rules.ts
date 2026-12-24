import { z } from "zod";
import { toCents } from "./number";

/** Written in dollars in the JSON file, integer cents once loaded. */
const money = z
  .number()
  .nonnegative()
  .refine((value) => Math.abs(value * 100 - Math.round(value * 100)) < 1e-6, "Use whole cents")
  .transform(toCents);
const positiveMoney = money.refine((cents) => cents > 0, "Must be more than 0");

const isoDate = z.iso.date();

const timeZone = z.string().refine((zone) => {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: zone });
    return true;
  } catch {
    return false;
  }
}, "Not a valid IANA time zone");

export const ruleSchema = z
  .strictObject({
    schemaVersion: z.literal(1),
    /** Same for every version of one account. The file is `<id>.v<version>.json`. */
    id: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/),
    version: z.int().positive(),
    /** draft: unfinished, and only shown in development. public: shown to everyone. */
    status: z.enum(["draft", "public"]),
    firm: z.string().min(1),
    accountName: z.string().min(1),
    startingBalance: positiveMoney,
    profitTarget: positiveMoney,

    /** Whether touching a loss limit exactly breaks it, or only going past it. */
    breachWhen: z.enum(["atOrBelow", "below"]),

    drawdown: z.strictObject({
      /**
       * static: the floor never moves.
       * endOfDayTrailing: it follows the highest end-of-day balance.
       * intradayTrailing: it follows the highest balance, open profit included.
       */
      type: z.enum(["static", "endOfDayTrailing", "intradayTrailing"]),
      amount: positiveMoney,
      /** Account balance at which the floor stops rising, or null if it never does. */
      floorStopsAt: positiveMoney.nullable(),
      /** Whether open losses can break the floor, or only closed ones. */
      includesUnrealized: z.boolean(),
    }),

    dailyLossLimit: z
      .strictObject({
        /** Measured from the balance at the start of the trading day. */
        amount: positiveMoney,
        includesUnrealized: z.boolean(),
        /**
         * pause: positions are closed at the limit and the rest of the day is skipped.
         * failBelowStart: a pause, unless that leaves less than the starting balance.
         */
        onBreach: z.enum(["fail", "pause", "failBelowStart"]),
      })
      .nullable(),

    /** Holds back a pass until it is met. It never fails the account. */
    consistency: z
      .strictObject({
        maxBestDayPercent: z.number().positive().max(100),
        /**
         * bestDayOverTotalProfit: best day <= percent x total profit.
         * bestDayBelowTotalProfit: best day < percent x total profit.
         * Add a new name for any other formula.
         */
        formula: z.enum(["bestDayOverTotalProfit", "bestDayBelowTotalProfit"]),
      })
      .nullable(),

    /** Days with at least one closed trade. */
    minTradingDays: z.int().nonnegative(),

    maxContracts: z
      .strictObject({
        /** In standard contracts. */
        limit: z.number().positive(),
        /** Micros that count as one standard contract. Use 1 if they count the same. */
        microsPerStandard: z.number().positive(),
        /** The account can't trade standard contracts at all. Left out, it can. */
        microsOnly: z.boolean().optional(),
        /** warn: the platform would reject the order, so flag it and carry on. */
        onBreach: z.enum(["fail", "warn"]),
      })
      .nullable(),

    timeLimit: z
      .strictObject({
        days: z.int().positive(),
        /** Counted from the first trade. "weekday" does not know about holidays. */
        unit: z.enum(["calendar", "weekday"]),
      })
      .nullable(),

    /**
     * trade: the account passes as soon as every requirement is met.
     * dayEnd: the firm looks only once the trading day is over, so profit given
     * back that day doesn't count. Left out, it means trade.
     */
    passChecked: z.enum(["trade", "dayEnd"]).optional(),

    sessionRollover: z.strictObject({
      time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
      timeZone,
    }),

    sourceUrl: z.url({ protocol: /^https$/ }).nullable(),
    /**
     * page: someone read the page at sourceUrl. excerpts: the numbers only match
     * parts of it quoted elsewhere, and visitors are told so. Left out, it means page.
     */
    sourceReadBy: z.enum(["page", "excerpts"]).optional(),
    lastVerified: isoDate.nullable(),
    /** Null if the firm gives no date. */
    effectiveDate: isoDate.nullable(),
    notes: z.string().optional(),
  })
  .superRefine((rule, ctx) => {
    const issue = (path: (string | number)[], message: string) =>
      ctx.addIssue({ code: "custom", path, message });

    if (rule.status === "public") {
      for (const key of ["sourceUrl", "lastVerified"] as const) {
        if (!rule[key]) issue([key], "Required for a public rule file");
      }
    }
    if (rule.lastVerified && rule.lastVerified > new Date().toISOString().slice(0, 10)) {
      issue(["lastVerified"], "Can't be in the future");
    }
    const { type, floorStopsAt, amount, includesUnrealized } = rule.drawdown;
    if (type === "static" && floorStopsAt !== null) {
      issue(["drawdown", "floorStopsAt"], "A static floor never moves, so this must be null");
    }
    if (type === "intradayTrailing" && !includesUnrealized) {
      issue(["drawdown", "includesUnrealized"], "Intraday trailing always includes open profit");
    }
    if (floorStopsAt !== null && floorStopsAt < rule.startingBalance - amount) {
      issue(["drawdown", "floorStopsAt"], "Below the starting floor");
    }
    if (amount >= rule.startingBalance) {
      issue(["drawdown", "amount"], "Must be less than the starting balance");
    }
  });

/** A validated rule file, with every amount in integer cents. */
export type AccountRules = z.output<typeof ruleSchema>;

/** Throws an error naming the file and every problem in it. */
export function parseRules(json: unknown, fileName: string): AccountRules {
  const result = ruleSchema.safeParse(json);
  if (!result.success) {
    const problems = result.error.issues.map(
      (issue) => `  - ${issue.path.join(".") || "file"}: ${issue.message}`,
    );
    throw new Error(`Rule file ${fileName} is not valid:\n${problems.join("\n")}`);
  }
  const expected = `${result.data.id}.v${result.data.version}.json`;
  if (fileName !== expected) {
    throw new Error(`Rule file ${fileName} should be named ${expected} to match its id and version.`);
  }
  return result.data;
}
