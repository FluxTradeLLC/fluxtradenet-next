import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { combineTrades } from "./combine";
import { consistencyRequiredProfit, evaluate, runCase } from "./engine";
import { parseNinjaTraderCsv } from "./parse";
import { mergePositions, type Position } from "./positions";
import type { AccountRules } from "./rules";
import { assignTimes, type TimedTrade } from "./time";

const ET = "America/New_York";
const $ = (dollars: number) => Math.round(dollars * 100);

/** A plain $50,000 account: every optional rule is off. */
function rules(overrides: Partial<AccountRules> = {}): AccountRules {
  return {
    schemaVersion: 1,
    id: "test",
    version: 1,
    status: "draft",
    firm: "Test",
    accountName: "Test",
    startingBalance: $(50_000),
    profitTarget: $(3_000),
    breachWhen: "atOrBelow",
    drawdown: {
      type: "intradayTrailing",
      amount: $(2_500),
      floorStopsAt: null,
      includesUnrealized: true,
    },
    dailyLossLimit: null,
    consistency: null,
    minTradingDays: 0,
    maxContracts: null,
    timeLimit: null,
    sessionRollover: { time: "18:00", timeZone: ET },
    sourceUrl: null,
    lastVerified: null,
    effectiveDate: null,
    ...overrides,
  };
}
const drawdown = (over: Partial<AccountRules["drawdown"]>) => ({ ...rules().drawdown, ...over });

interface Spec {
  net: number;
  mae?: number | null;
  mfe?: number | null;
  day?: string;
  qty?: number;
  instrument?: string;
  start?: number;
  end?: number;
}

let clock = 0;
function trade({ net, mae, mfe, day = "2026-01-05", qty = 1, instrument = "NQ 03-26", start, end }: Spec): TimedTrade {
  clock += 10_000;
  const cents = (value: number | null | undefined, fallback: number) =>
    value === null ? null : $(value ?? fallback);
  const wall = { year: 2026, month: 1, day: 5, hour: 9, minute: 0, second: 0 };
  return {
    line: clock,
    tradeNumber: String(clock / 10_000),
    instrument,
    account: "A",
    strategy: "",
    direction: "long",
    quantity: qty,
    entryPrice: null,
    exitPrice: null,
    entryTime: wall,
    exitTime: wall,
    feesCents: 0,
    grossProfitCents: $(net),
    netProfitCents: $(net),
    maeCents: cents(mae, Math.max(-net, 0)),
    mfeCents: cents(mfe, Math.max(net, 0)),
    entryMs: start ?? clock,
    exitMs: end ?? clock + 5_000,
    tradingDay: day,
  };
}
const positions = (...specs: Spec[]): Position[] => mergePositions(specs.map(trade));

describe("intraday trailing drawdown", () => {
  it("matches the worked example: MFE $1,100, close +$400", () => {
    for (const path of ["pessimistic", "optimistic"] as const) {
      const result = runCase(positions({ net: 400, mfe: 1_100 }), rules(), path);
      expect(result.steps[0]).toMatchObject({
        balanceCents: $(50_400),
        floorCents: $(48_600),
        cushionCents: $(1_800),
      });
    }
  });

  it("fails on the way down from an open profit, even if the trade closes green", () => {
    const result = evaluate(positions({ net: 2_000, mfe: 2_000 }, { net: 10, mae: 2_500 }), rules());
    expect(result.verdict).toBe("failed");
    expect(result.pessimistic.failure).toMatchObject({
      rule: "drawdown",
      moment: "worstPoint",
      valueCents: $(49_500),
      // The second trade's own $10 best point also counts.
      limitCents: $(49_510),
    });
  });

  it("stops the floor at its lock level", () => {
    const locked = rules({
      profitTarget: $(9_000),
      drawdown: drawdown({ floorStopsAt: $(50_000) }),
    });
    const { steps } = runCase(positions({ net: 1_000 }, { net: 4_000 }), locked, "pessimistic");
    expect(steps.map((step) => step.floorCents)).toEqual([$(48_500), $(50_000)]);
    expect(steps[1].cushionCents).toBe($(5_000));
  });

  it("can fail at the close when the best point came last", () => {
    const result = runCase(positions({ net: 0, mfe: 2_600 }), rules(), "optimistic");
    expect(result.failure).toMatchObject({ rule: "drawdown", moment: "close" });
  });
});

describe("other drawdown types", () => {
  it("never moves a static floor", () => {
    const fixed = rules({ drawdown: drawdown({ type: "static" }) });
    const { steps } = runCase(
      positions({ net: 2_000 }, { net: 100, day: "2026-01-06" }),
      fixed,
      "pessimistic",
    );
    expect(steps.map((step) => step.floorCents)).toEqual([$(47_500), $(47_500)]);
  });

  it("moves an end-of-day floor only once the day is over", () => {
    const eod = rules({ drawdown: drawdown({ type: "endOfDayTrailing" }) });
    const { steps } = runCase(
      positions(
        { net: 1_500, mfe: 2_400 },
        { net: -500 },
        { net: -100, day: "2026-01-06" },
        { net: -100, day: "2026-01-07" },
      ),
      eod,
      "pessimistic",
    );
    // Day 1 ends at 51,000, not its 51,500 high. The floor never falls back.
    expect(steps.map((step) => step.floorCents)).toEqual([
      $(47_500),
      $(47_500),
      $(48_500),
      $(48_500),
    ]);
  });

  it("ignores open losses when the rule only counts closed trades", () => {
    const closedOnly = rules({ drawdown: drawdown({ type: "static", includesUnrealized: false }) });
    expect(evaluate(positions({ net: 100, mae: 4_000 }), closedOnly).verdict).toBe("unfinished");
    expect(evaluate(positions({ net: -2_500 }), closedOnly).verdict).toBe("failed");
  });
});

describe("touching a limit exactly", () => {
  const touch = () => positions({ net: 0, mae: 2_500 });
  const cent = () => positions({ net: 0, mae: 2_500.01 });
  const nearly = () => positions({ net: 0, mae: 2_499.99 });

  it("fails when the rule is at or below", () => {
    expect(evaluate(touch(), rules()).verdict).toBe("failed");
    expect(evaluate(nearly(), rules()).verdict).toBe("unfinished");
  });
  it("survives when the rule is below, but not by a cent more", () => {
    expect(evaluate(touch(), rules({ breachWhen: "below" })).verdict).toBe("unfinished");
    expect(evaluate(cent(), rules({ breachWhen: "below" })).verdict).toBe("failed");
  });
});

describe("daily loss limit", () => {
  const daily = (onBreach: "fail" | "pause" | "failBelowStart", includesUnrealized = true) =>
    rules({ dailyLossLimit: { amount: $(1_000), includesUnrealized, onBreach } });

  it("fails the account", () => {
    const { pessimistic } = evaluate(positions({ net: -600 }, { net: -100, mae: 400 }), daily("fail"));
    expect(pessimistic.failure).toMatchObject({
      rule: "dailyLoss",
      moment: "worstPoint",
      limitCents: $(49_000),
      dayProfitCents: $(-1_000),
    });
  });

  it("closes the trade at the limit, skips the day, then resumes", () => {
    const { steps } = runCase(
      positions({ net: 300, mae: 1_200 }, { net: 500 }, { net: 200, day: "2026-01-06" }),
      daily("pause"),
      "pessimistic",
    );
    expect(steps.map((step) => step.action)).toEqual(["flattened", "skipped", "closed"]);
    expect(steps.map((step) => step.balanceCents)).toEqual([$(49_000), $(49_000), $(49_200)]);
  });

  it("keeps the whole loss when it only counts closed trades", () => {
    const { steps } = runCase(
      positions({ net: -1_200, mae: 1_300 }, { net: 500 }),
      daily("pause", false),
      "pessimistic",
    );
    expect(steps.map((step) => step.action)).toEqual(["closed", "skipped"]);
    expect(steps[1].balanceCents).toBe($(48_800));
  });

  it("can fail the account only when it ends up below the starting balance", () => {
    // Take Profit Trader's own example: $52,000 falling to $51,000 is a pause.
    const mixed = daily("failBelowStart");
    const ahead = runCase(positions({ net: 2_000 }, { net: -1_500, day: "2026-01-06" }), mixed, "pessimistic");
    expect(ahead.failure).toBeNull();
    expect(ahead.steps.at(-1)).toMatchObject({ action: "flattened", balanceCents: $(51_000) });
    const level = runCase(positions({ net: 1_000 }, { net: -1_500, day: "2026-01-06" }), mixed, "pessimistic");
    expect(level.failure).toBeNull();
    const behind = runCase(positions({ net: 200 }, { net: -1_200, day: "2026-01-06" }), mixed, "pessimistic");
    expect(behind.failure).toMatchObject({ rule: "dailyLoss", limitCents: $(49_200) });
  });

  it("starts again each trading day", () => {
    const twoDays = positions({ net: -600 }, { net: -600, day: "2026-01-06" });
    expect(evaluate(twoDays, daily("fail")).verdict).toBe("unfinished");
  });

  it("reports whichever limit was reached first", () => {
    const { failure } = runCase(positions({ net: -3_000 }), daily("fail"), "pessimistic");
    expect(failure?.rule).toBe("dailyLoss");
    const nearFloor = positions({ net: -900 }, { net: -900, day: "2026-01-06" }, { net: -900, day: "2026-01-07" });
    expect(runCase(nearFloor, daily("pause"), "pessimistic").failure?.rule).toBe("drawdown");
  });
});

describe("when MAE and MFE conflict or are missing", () => {
  it("is uncertain when the order decides the result", () => {
    const result = evaluate(positions({ net: 0, mae: 1_500, mfe: 1_100 }), rules());
    expect(result.pessimistic.status).toBe("failed");
    expect(result.optimistic.status).toBe("unfinished");
    expect(result.verdict).toBe("uncertain");
    expect(result.explanation).toMatch(/best or worst point first/);
  });

  it("is uncertain for one big winner that could have dipped back to entry", () => {
    expect(evaluate(positions({ net: 3_000, mae: 0, mfe: 3_000 }), rules()).verdict).toBe("uncertain");
  });

  it("gives one verdict when both cases fail, even at different trades", () => {
    const result = evaluate(positions({ net: 0, mae: 1_500, mfe: 1_100 }, { net: -2_000 }), rules());
    expect(result.verdict).toBe("failed");
    expect(result.sameStoppingPoint).toBe(false);
  });

  it("says a clean result can't be verified without MAE and MFE", () => {
    const result = evaluate(positions({ net: 3_000, mae: null, mfe: null }), rules());
    expect(result.pessimistic.status).toBe("passed");
    expect(result.verdict).toBe("unverifiable");
    expect(result.explanation).toMatch(/can't be verified/);
  });

  it("still fails when closed trades alone break the rule", () => {
    const result = evaluate(positions({ net: -2_500, mae: null, mfe: null }), rules());
    expect(result.verdict).toBe("failed");
    expect(result.explanation).toMatch(/may have failed sooner/);
  });

  it("doesn't need them when no rule looks at open profit", () => {
    const closedOnly = rules({ drawdown: drawdown({ type: "static", includesUnrealized: false }) });
    const result = evaluate(positions({ net: 3_000, mae: null, mfe: null }), closedOnly);
    expect(result.verdict).toBe("passed");
  });
});

describe("passing", () => {
  const limit = { maxBestDayPercent: 30, formula: "bestDayOverTotalProfit" } as const;

  it("needs $5,000 total profit for a $1,500 best day at 30%", () => {
    expect(consistencyRequiredProfit($(1_500), limit)).toBe($(5_000));
  });

  it("needs a cent more when the best day has to be below the limit", () => {
    // Take Profit Trader: a $2,000 best day at 50% needs more than $4,000.
    const below = { maxBestDayPercent: 50, formula: "bestDayBelowTotalProfit" } as const;
    expect(consistencyRequiredProfit($(2_000), below)).toBe($(4_000.01));
    expect(consistencyRequiredProfit(0, below)).toBe(0);
  });

  it("waits for the consistency rule after the target is met", () => {
    const days = [1_500, 1_000, 1_000, 1_000, 499, 1].map((net, i) => ({
      net,
      day: `2026-01-${String(5 + i).padStart(2, "0")}`,
    }));
    const strict = rules({ consistency: limit });
    const early = runCase(positions(...days.slice(0, 5)), strict, "pessimistic");
    expect(early).toMatchObject({ status: "unfinished", pending: ["consistency"] });
    expect(early.consistencyRequiredCents).toBe($(5_000));
    const full = runCase(positions(...days), strict, "pessimistic");
    expect(full).toMatchObject({ status: "passed", passedOn: { tradingDay: "2026-01-10" } });
  });

  it("waits for the minimum number of days", () => {
    const strict = rules({ minTradingDays: 2, drawdown: drawdown({ type: "static" }) });
    const oneDay = [{ net: 3_000 }, { net: 100 }];
    expect(runCase(positions(...oneDay), strict, "pessimistic").pending).toEqual(["minTradingDays"]);
    const result = runCase(positions(...oneDay, { net: 1, day: "2026-01-06" }), strict, "pessimistic");
    expect(result.passedOn?.tradingDay).toBe("2026-01-06");
  });

  it("stops at the pass and ignores later losses", () => {
    const result = evaluate(positions({ net: 3_000 }, { net: -9_000 }), rules({ drawdown: drawdown({ type: "static" }) }));
    expect(result.verdict).toBe("passed");
    expect(result.pessimistic.steps).toHaveLength(1);
  });
});

describe("contract and time limits", () => {
  const max = (onBreach: "fail" | "warn") =>
    rules({ maxContracts: { limit: 5, microsPerStandard: 10, onBreach } });

  it("counts micros against the limit", () => {
    const micros = (qty: number) => positions({ net: 1, qty, instrument: "MNQ 03-26" });
    expect(evaluate(micros(50), max("fail")).verdict).toBe("unfinished");
    expect(evaluate(micros(51), max("fail")).pessimistic.failure?.rule).toBe("maxContracts");
    expect(runCase(micros(51), max("warn"), "pessimistic").oversized).toHaveLength(1);
  });

  it("flags any standard contract on a micros-only account", () => {
    const signature = rules({ maxContracts: { limit: 0.5, microsPerStandard: 10, microsOnly: true, onBreach: "warn" } });
    const flagged = (qty: number, instrument: string) =>
      runCase(positions({ net: 1, qty, instrument }), signature, "pessimistic").oversized.length;
    expect(flagged(5, "MNQ 03-26")).toBe(0);
    expect(flagged(6, "MNQ 03-26")).toBe(1);
    const roomy = rules({ maxContracts: { limit: 2, microsPerStandard: 10, microsOnly: true, onBreach: "warn" } });
    expect(runCase(positions({ net: 1, qty: 1, instrument: "NQ 03-26" }), roomy, "pessimistic").oversized).toHaveLength(1);
  });

  it("adds up overlapping trades", () => {
    const overlapping = positions(
      { net: 1, qty: 3, start: 1e6, end: 2e6 },
      { net: 1, qty: 3, start: 1.5e6, end: 2.5e6 },
    );
    expect(overlapping).toHaveLength(1);
    expect(evaluate(overlapping, max("fail")).pessimistic.failure?.rule).toBe("maxContracts");
  });

  it("ends the evaluation when time runs out", () => {
    const span = positions({ net: 1, day: "2026-01-05" }, { net: 1, day: "2026-01-12" });
    const within = (days: number, unit: "calendar" | "weekday") =>
      evaluate(span, rules({ timeLimit: { days, unit } })).pessimistic.failure?.rule;
    expect(within(8, "calendar")).toBeUndefined();
    expect(within(7, "calendar")).toBe("timeLimit");
    expect(within(6, "weekday")).toBeUndefined();
    expect(within(5, "weekday")).toBe("timeLimit");
  });
});

describe("merging rows into positions", () => {
  it("sums fills of one order without calling them approximate", () => {
    const [position, ...rest] = positions(
      { net: 100, mae: 50, mfe: 200, qty: 2, start: 1e6, end: 2e6 },
      { net: 150, mae: 75, mfe: 300, qty: 3, start: 1.001e6, end: 2e6 },
    );
    expect(rest).toEqual([]);
    expect(position).toMatchObject({
      netProfitCents: $(250),
      maeCents: $(125),
      mfeCents: $(500),
      peakStandard: 5,
      approximate: false,
    });
  });

  it("marks trades with different times as approximate", () => {
    const merged = positions({ net: 1, start: 1e6, end: 2e6 }, { net: 1, start: 1.5e6, end: 2e6 });
    expect(merged).toHaveLength(1);
    expect(merged[0].approximate).toBe(true);
  });

  it("keeps a reversal as two positions", () => {
    expect(positions({ net: 1, start: 1e6, end: 2e6 }, { net: 1, start: 2e6, end: 3e6 })).toHaveLength(2);
  });

  it("refuses to mix accounts", () => {
    expect(() => mergePositions([trade({ net: 1 }), { ...trade({ net: 1 }), account: "B" }])).toThrow(
      /one account/,
    );
  });
});

describe("real exports", () => {
  const read = (date: string) => {
    const file = new URL(`./__fixtures__/${date}.csv`, import.meta.url);
    const result = parseNinjaTraderCsv(readFileSync(file, "utf8"));
    if (!result.ok) throw new Error(result.error);
    return result.trades;
  };
  const load = (dates: string[], account: string) => {
    const { trades } = combineTrades(dates.map(read));
    const chosen = trades.filter((t) => t.account === account);
    return mergePositions(assignTimes(chosen, ET, rules().sessionRollover));
  };
  const may = ["2026-05-05", "2026-05-06", "2026-05-07", "2026-05-08"];

  it("fails SimORMS1a on its second position on December 16", () => {
    const merged = load(["2026-12-16"], "SimORMS1a");
    expect(merged.map((position) => position.trades.length)).toEqual([4, 4]);
    const { pessimistic } = evaluate(merged, rules());
    expect(pessimistic.failure).toMatchObject({ rule: "drawdown", position: merged[1] });
  });

  it("adds up both evaluations across four daily files", () => {
    for (const [account, total] of [
      ["EVAL-A", 1_593.8],
      ["EVAL-B", 1_458.8],
    ] as const) {
      const merged = load(may, account);
      const result = evaluate(merged, rules());
      expect(result.pessimistic.tradingDays).toBe(4);
      expect(result.pessimistic.steps.at(-1)?.totalProfitCents).toBe($(total));
      expect(result.verdict).toBe("unverifiable");
    }
  });

  it("counts a trade once when files overlap, but keeps identical fills", () => {
    const day = read("2026-05-08");
    const again = combineTrades([day, read("2026-05-08")]);
    expect(again.trades).toHaveLength(day.length);
    expect(again.duplicates).toBe(day.length);
    const fill = trade({ net: 5 });
    expect(combineTrades([[fill, { ...fill }], [{ ...fill }]]).trades).toHaveLength(2);
  });
});

it("resets the daily loss at the session rollover, with fees counted once", () => {
  const header =
    "Trade number,Instrument,Account,Market pos.,Qty,Entry price,Exit price,Entry time,Exit time,Profit,Commission,MAE,MFE";
  const row = (n: number, time: string) =>
    `${n},NQ 03-26,A,Long,1,20000,19975,1/5/2026 ${time}:00 PM,1/5/2026 ${time}:30 PM,($504.00),$4.00,$500.00,$0.00`;
  const run = (second: string) => {
    const parsed = parseNinjaTraderCsv([header, row(1, "5:30"), row(2, second)].join("\n"));
    if (!parsed.ok) throw new Error(parsed.error);
    const timed = assignTimes(parsed.trades, ET, rules().sessionRollover);
    const limit = rules({
      dailyLossLimit: { amount: $(1_008), includesUnrealized: true, onBreach: "fail" },
    });
    return evaluate(mergePositions(timed), limit).pessimistic;
  };
  // Two losses of $504 after fees reach the limit exactly, unless split by 6 PM.
  expect(run("5:45").failure?.rule).toBe("dailyLoss");
  expect(run("6:05").failure).toBeNull();
  expect(run("6:05").steps.at(-1)?.balanceCents).toBe($(48_992));
});

it("ignores profit given back the same day when the firm checks at the day's end", () => {
  const over = { minTradingDays: 0, consistency: null, drawdown: drawdown({ type: "static" }) } as const;
  const target = rules().profitTarget / 100;
  const sameDay = positions({ net: target }, { net: -100 });
  expect(runCase(sameDay, rules(over), "pessimistic").status).toBe("passed");
  expect(runCase(sameDay, rules({ ...over, passChecked: "dayEnd" }), "pessimistic").status).not.toBe("passed");
  const held = positions({ net: target + 100 }, { net: -100 });
  expect(runCase(held, rules({ ...over, passChecked: "dayEnd" }), "pessimistic").status).toBe("passed");
});
