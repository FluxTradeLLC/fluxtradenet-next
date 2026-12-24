import { describe, expect, it } from "vitest";
import { runCase } from "./engine";
import { drawDays, simulate } from "./odds";
import type { Position } from "./positions";
import type { AccountRules } from "./rules";
import { buildOddsReport, capDailyLoss, resize, resizeContracts } from "./what-if";

const $ = (dollars: number) => dollars * 100;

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
    drawdown: { type: "static", amount: $(2_000), floorStopsAt: null, includesUnrealized: true },
    dailyLossLimit: null,
    consistency: null,
    minTradingDays: 0,
    maxContracts: null,
    timeLimit: null,
    sessionRollover: { time: "18:00", timeZone: "America/New_York" },
    sourceUrl: null,
    lastVerified: null,
    effectiveDate: null,
    ...overrides,
  };
}

/** `n`th weekday from Monday, January 5, 2026. */
const weekday = (n: number) =>
  new Date(Date.UTC(2026, 0, 5 + Math.floor(n / 5) * 7 + (n % 5))).toISOString().slice(0, 10);

interface Spec {
  net: number;
  mae?: number;
  mfe?: number;
  contracts?: number;
  /** New York time, in winter. */
  hour?: number;
}
function position(day: number, { net, mae, mfe, contracts = 1, hour = 10 }: Spec): Position {
  const entryMs = Date.parse(weekday(day)) + (hour + 5) * 3_600_000;
  return {
    trades: [],
    instruments: ["NQ 03-26"],
    direction: "long",
    entryMs,
    exitMs: entryMs + 60_000,
    tradingDay: weekday(day),
    netProfitCents: $(net),
    feesCents: 0,
    maeCents: $(mae ?? Math.max(-net, 0)),
    mfeCents: $(mfe ?? Math.max(net, 0)),
    contracts,
    peakStandard: contracts,
    peakMicro: 0,
    approximate: false,
    borrowedFrom: null,
    estimatedTrade: false,
  };
}
/** One entry per day, each a list of trades. */
const build = (days: Spec[][]) => days.flatMap((specs, day) => specs.map((spec) => position(day, spec)));
const repeat = (count: number, day: (index: number) => Spec[]) => Array.from({ length: count }, (_, i) => day(i));
const historyOf = (days: Spec[][]) =>
  days.map((specs, day) => ({ tradingDay: weekday(day), positions: specs.map((s) => position(day, s)) }));

describe("simulate", () => {
  const run = (days: Spec[][], over: Partial<AccountRules> = {}, simulations = 10_000) => {
    const r = rules(over);
    return simulate(historyOf(days), r, drawDays(days.length, r, { simulations }));
  };

  it("agrees with the exact odds of a random walk", () => {
    // Up or down $1,000 a day with equal odds: +3 before -2 has probability 2/5.
    const { pessimistic, optimistic } = run(repeat(20, (i) => [{ net: i % 2 ? 1_000 : -1_000 }]));
    expect(pessimistic.passed / 10_000).toBeCloseTo(0.4, 1);
    expect(Math.abs(pessimistic.passed / 10_000 - 0.4)).toBeLessThan(0.015);
    expect(optimistic).toEqual(pessimistic);
    expect(pessimistic.passed + pessimistic.failed + pessimistic.unfinished).toBe(10_000);
    // It can only pass on an odd day, three at the soonest.
    expect(pessimistic.medianDaysToPass! % 2).toBe(1);
  });

  it("gives the same odds every time", () => {
    const days = repeat(25, (i) => [{ net: ((i * 37) % 11) * 100 - 450 }]);
    expect(run(days)).toEqual(run(days));
  });

  it("counts days to a certain pass, and unfinished runs", () => {
    expect(run(repeat(20, () => [{ net: 1_000 }]), {}, 100).pessimistic).toEqual({
      passed: 100,
      failed: 0,
      unfinished: 0,
      medianDaysToPass: 3,
    });
    expect(run(repeat(20, () => [{ net: 0 }]), {}, 100).pessimistic).toEqual({
      passed: 0,
      failed: 0,
      unfinished: 100,
      medianDaysToPass: null,
    });
  });

  it("keeps each day's trades together and in order", () => {
    // Down first would fail at once. Up first survives, and gains $100 a day.
    const upFirst = run(repeat(20, () => [{ net: 2_100 }, { net: -2_000 }]), {}, 50);
    expect(upFirst.pessimistic.failed).toBe(0);
    const downFirst = run(repeat(20, () => [{ net: -2_000 }, { net: 2_100 }]), {}, 50);
    expect(downFirst.pessimistic.failed).toBe(50);
  });

  it("treats the same day drawn twice in a row as two days", () => {
    const daily = { amount: $(1_000), includesUnrealized: true, onBreach: "fail" as const };
    const odds = run(repeat(20, () => [{ net: -600 }]), { dailyLossLimit: daily }, 50);
    // It lasts to the $2,000 drawdown, so no single day reached $1,000.
    expect(odds.pessimistic.failed).toBe(50);
    const once = historyOf([[{ net: 1_000 }]]);
    const r = rules({ minTradingDays: 5 });
    expect(simulate(once, r, drawDays(1, r, { simulations: 10 })).pessimistic.medianDaysToPass).toBe(5);
  });

  it("gives a range when price order matters", () => {
    const trailing = { ...rules().drawdown, type: "intradayTrailing" as const };
    const days = repeat(20, () => [{ net: 500, mfe: 1_500, mae: 600 }]);
    const { pessimistic, optimistic } = run(days, { drawdown: trailing }, 50);
    expect(pessimistic.failed).toBe(50);
    expect(optimistic.passed).toBe(50);
  });

  it("applies a time limit at the trader's own pace", () => {
    const timeLimit = { days: 10, unit: "weekday" as const };
    const r = rules({ timeLimit, profitTarget: $(700) });
    // $100 a day needs 7 days, which is 14 weekdays when trading every other one.
    const everyDay = historyOf(repeat(20, () => [{ net: 100 }]));
    const everyOther = everyDay.map((day, i) => ({ ...day, tradingDay: weekday(i * 2) }));
    const draws = drawDays(20, r, { simulations: 20 });
    expect(simulate(everyDay, r, draws).pessimistic.passed).toBe(20);
    expect(simulate(everyOther, r, draws).pessimistic.failed).toBe(20);
  });
});

describe("what-if edits", () => {
  it("rounds down to whole contracts and never below one", () => {
    expect([resizeContracts(10, 25), resizeContracts(3, 50), resizeContracts(1, 50)]).toEqual([2, 1, 1]);
  });

  it("scales a trade by the contracts actually left", () => {
    const [trade] = build([[{ net: -300, mfe: 90, contracts: 3 }]]);
    expect(resize(trade, 75)).toMatchObject({
      contracts: 2,
      netProfitCents: $(-200),
      maeCents: $(200),
      mfeCents: $(60),
      peakStandard: 2,
    });
  });

  it("applies a daily cap only after a trade has closed", () => {
    const day = build([[{ net: -400 }, { net: -900 }, { net: 2_000 }]]);
    expect(capDailyLoss(day, $(500))).toEqual(day.slice(0, 2));
    expect(capDailyLoss(day, $(400))).toEqual(day.slice(0, 1));
  });
});

describe("buildOddsReport", () => {
  const options = { simulations: 1_000 };

  it("gives nothing below 20 trading days", () => {
    const report = buildOddsReport(build(repeat(19, () => [{ net: 100 }])), rules(), options);
    expect(report).toEqual({ historyDays: 19, odds: null, whatIfs: [], smallestSize: true });
    expect(buildOddsReport(build(repeat(20, () => [{ net: 100 }])), rules(), options).odds).not.toBeNull();
  });

  it("finds the change that would have helped and ranks it first", () => {
    // Mornings win. Afternoons lose it all.
    const days = repeat(24, (i) => [{ net: 300, hour: 10 }, { net: i % 2 ? -200 : -500, hour: 14 }]);
    const { whatIfs, odds, smallestSize } = buildOddsReport(build(days), rules(), options);
    expect(whatIfs[0].change).toEqual({ kind: "cutoff", hour: 14 });
    expect(whatIfs[0].odds.pessimistic.passed).toBe(1_000);
    expect(whatIfs[0].affected).toBe(24);
    expect(whatIfs[0].improvement).toBeCloseTo(100 - odds!.pessimistic.passed / 10, 5);
    expect(whatIfs.map((w) => w.improvement)).toEqual(
      whatIfs.map((w) => w.improvement).sort((a, b) => b - a),
    );
    // Cutoffs from 11 AM to 1 PM leave out the same trades as 2 PM.
    expect(whatIfs.filter((w) => w.change.kind === "cutoff")).toHaveLength(1);
    expect(whatIfs.filter((w) => w.change.kind === "size")).toEqual([]);
    expect(smallestSize).toBe(true);
  });

  it("orders the clock by trading session, so evening trades come first", () => {
    const days = repeat(20, () => [{ net: 100, hour: -4 }, { net: -50, hour: 10 }]);
    const [cutoff] = buildOddsReport(build(days), rules(), options).whatIfs.filter(
      (w) => w.change.kind === "cutoff",
    );
    // -4 is 8 PM the evening before, which a morning cutoff keeps.
    expect(cutoff).toMatchObject({ affected: 20, change: { hour: 10 } });
    expect(cutoff.odds.pessimistic.failed).toBe(0);
  });

  it("says how many trades were too small to reduce", () => {
    const days = repeat(20, () => [{ net: 200, contracts: 4 }, { net: -150, contracts: 1 }]);
    const { whatIfs } = buildOddsReport(build(days), rules(), options);
    const half = whatIfs.find((w) => w.change.kind === "size" && w.change.percent === 50);
    expect(half).toMatchObject({ affected: 20, keptAtOneContract: 20 });
  });
});

it("matches runCase when a history is replayed in order", () => {
  const days = repeat(20, (i) => [{ net: ((i * 7) % 5) * 300 - 500 }, { net: 120 }]);
  const r = rules();
  const inOrder = { simulations: 1, horizonDays: 20, days: Uint32Array.from({ length: 20 }, (_, i) => i) };
  const result = runCase(build(days), r, "pessimistic");
  expect(result.status).not.toBe("unfinished");
  expect(simulate(historyOf(days), r, inOrder).pessimistic[result.status]).toBe(1);
});
