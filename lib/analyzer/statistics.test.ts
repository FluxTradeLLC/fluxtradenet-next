import { describe, expect, it } from "vitest";
import { runCase } from "./engine";
import { explainDecision } from "./explain";
import { testRules } from "./__fixtures__/test-rules";
import type { Position } from "./positions";
import type { AccountRules } from "./rules";
import { tradeStatistics } from "./statistics";

const $ = (dollars: number) => Math.round(dollars * 100);
type Spec = Partial<Position> & { day?: number; net: number; minutes?: number };
const build = (specs: Spec[]): Position[] =>
  specs.map(({ day = 5, net, minutes = 1, ...rest }, i) => {
    const entryMs = Date.UTC(2026, 0, day, 15, i * 5);
    return {
      trades: [],
      instruments: ["NQ 03-26"],
      direction: "long",
      entryMs,
      exitMs: entryMs + minutes * 60_000,
      tradingDay: `2026-01-${String(day).padStart(2, "0")}`,
      netProfitCents: $(net),
      feesCents: $(4),
      maeCents: $(Math.max(-net, 0)),
      mfeCents: $(Math.max(net, 0)),
      contracts: 1,
      peakStandard: 1,
      peakMicro: 0,
      approximate: false,
      borrowedFrom: null,
      estimatedTrade: false,
      ...rest,
    };
  });

describe("tradeStatistics", () => {
  // Running total: 300, 200, 200, 50 | 250, 550, 150. Days: +50, +100.
  const stats = tradeStatistics(
    build([
      { net: 300, minutes: 10 },
      { net: -100, direction: "short", minutes: 2 },
      { net: 0 },
      { net: -150, minutes: 4 },
      { net: 200, day: 6, direction: "short", minutes: 20 },
      { net: 300, day: 6, contracts: 3 },
      { net: -400, day: 6, minutes: 6 },
    ]),
  );

  it("adds up profit and loss", () => {
    expect(stats).toMatchObject({
      totalCents: $(150),
      longCents: $(50),
      shortCents: $(100),
      feesCents: $(28),
      grossCents: $(178),
      grossProfitCents: $(800),
      grossLossCents: $(650),
    });
    expect(stats.profitFactor).toBeCloseTo(800 / 650);
  });

  it("counts trades", () => {
    expect(stats).toMatchObject({
      trades: 7, longTrades: 5, shortTrades: 2, mixedTrades: 0, contracts: 9,
      wins: 3, losses: 3, even: 1, longestWinStreak: 2, longestLossStreak: 1,
      longPercentProfitable: 40, shortPercentProfitable: 50,
    });
    expect(stats.percentProfitable).toBeCloseTo((3 / 7) * 100);
  });

  it("measures drawdown overall and within a day", () => {
    // 550 down to 150 on day two. Overall that is also the worst fall.
    expect(stats).toMatchObject({ maxDrawdownCents: $(400), dailyMaxDrawdownCents: $(400) });
    // A fall spread over two days is worse overall than on either day.
    const spread = tradeStatistics(build([{ net: 100 }, { net: -300 }, { net: -200, day: 6 }]));
    expect(spread).toMatchObject({ maxDrawdownCents: $(500), dailyMaxDrawdownCents: $(300) });
  });

  it("averages trades, times and days", () => {
    expect(stats.averageWinCents).toBeCloseTo($(800) / 3);
    expect(stats.averageLossCents).toBeCloseTo($(-650) / 3);
    expect(stats.winLossRatio).toBeCloseTo(800 / 650);
    expect(stats.averageLossTimeMs).toBe(4 * 60_000);
    expect(stats).toMatchObject({
      largestWinCents: $(300), largestLossCents: $(-400), tradingDays: 2, winningDays: 2, losingDays: 0,
      averageDayCents: $(75), bestDayCents: $(100), worstDayCents: $(50), tradesPerDay: 3.5,
    });
  });

  it("annualizes Sharpe from daily results", () => {
    // Mean 75, sample deviation 35.355.
    expect(stats.sharpe).toBeCloseTo((75 / Math.sqrt(1250)) * Math.sqrt(252));
    expect(stats.sortino).toBeNull();
    const mixed = tradeStatistics(build([{ net: 300 }, { net: -100, day: 6 }]));
    expect(mixed.sortino).toBeCloseTo((100 / Math.sqrt(5_000)) * Math.sqrt(252));
  });

  it("leaves out what can't be worked out", () => {
    const one = tradeStatistics(build([{ net: 100, maeCents: null, mfeCents: null, direction: null }]));
    expect(one).toMatchObject({
      profitFactor: null, averageLossCents: null, winLossRatio: null, largestLossCents: null,
      sharpe: null, sortino: null, dailyDeviationCents: null, recoveryFactor: null,
      averageMaeCents: null, longPercentProfitable: null, mixedTrades: 1, maxDrawdownCents: 0,
    });
  });
});

describe("explainDecision", () => {
  const explain = (specs: Spec[], over: Partial<AccountRules> = {}) => {
    const rules: AccountRules = {
      ...testRules, dailyLossLimit: null, consistency: null, minTradingDays: 0, maxContracts: null, ...over,
    };
    return explainDecision(runCase(build(specs), rules, "pessimistic"), rules);
  };

  it("walks through a trailing drawdown failure", () => {
    const { position, steps } = explain([
      { net: 500 },
      { net: -2_600, mfeCents: $(400), maeCents: $(2_700) },
    ]);
    expect(position?.netProfitCents).toBe($(-2_600));
    expect(steps).toEqual([
      "Before this trade, the balance was $50,500.00.",
      "While this trade was open, its profit lifted the account to $50,900.00, its highest value so far.",
      "The floor follows $2,500.00 below that, so it was $48,400.00.",
      "At its worst point the trade was down $2,700.00, which took the account to $47,800.00.",
      "That is $600.00 below the floor, so the maximum drawdown rule was broken.",
    ]);
  });

  it("says when the floor has stopped rising, and when it is only touched", () => {
    const { steps } = explain([{ net: 2_900 }, { net: -2_900 }]);
    expect(steps[2]).toContain("stops rising at $50,000.00");
    expect(steps[4]).toContain("exactly at the floor");
  });

  it("explains a daily loss failure from the day's own start", () => {
    const dailyLossLimit = { amount: $(1_000), includesUnrealized: true, onBreach: "fail" as const };
    const { steps } = explain([{ net: 500 }, { net: -700, day: 6 }, { net: -400, day: 6 }], { dailyLossLimit });
    expect(steps[1]).toContain("started at $50,500.00");
    expect(steps[1]).toContain("limit for the day was $49,500.00");
    expect(steps[3]).toContain("$100.00 below the limit");
  });

  it("explains a pass and an open account", () => {
    const pass = explain([{ net: 2_000 }, { net: 1_200, day: 6 }], { minTradingDays: 2 });
    expect(pass.steps[1]).toContain("$53,200.00");
    expect(pass.steps.at(-1)).toContain("the account passed");
    const open = explain([{ net: 1_000 }], { consistency: testRules.consistency });
    expect(open.position).toBeNull();
    expect(open.steps.join(" ")).toContain("$2,000.00 more");
  });
});
