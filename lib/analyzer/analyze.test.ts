import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { analyze, loadFiles, missingKey, suggestCopySources, type AnalyzeOptions } from "./analyze";
import { testRules } from "./__fixtures__/test-rules";

/** The size, goal and drawdown the evaluations in the fixtures really had. */
const rules = {
  ...testRules,
  profitTarget: 300_000,
  drawdown: { ...testRules.drawdown, amount: 200_000, floorStopsAt: null },
  dailyLossLimit: null,
  consistency: null,
  minTradingDays: 0,
};
const files = ["2026-05-05", "2026-05-06", "2026-05-07", "2026-05-08"].map((name) => ({
  name,
  text: readFileSync(new URL(`./__fixtures__/${name}.csv`, import.meta.url), "utf8"),
}));
const { trades, accounts, questions, errors } = loadFiles(files, {});
const options = (over: Partial<AnalyzeOptions>): AnalyzeOptions => ({
  account: "EVAL-A",
  timeZone: "America/New_York",
  rules,
  copiedFrom: null,
  rejectedMissing: new Set(),
  endingBalanceCents: null,
  ...over,
});

it("joins several files and keeps the worst MAE/MFE quality per account", () => {
  expect(errors).toEqual([]);
  expect(questions).toEqual([]);
  expect(accounts.find((a) => a.account === "EVAL-A")).toEqual({
    account: "EVAL-A",
    tradeCount: 31,
    excursions: "placeholder",
  });
});

it("reports a file it can't read without losing the others", () => {
  const mixed = loadFiles([files[0], { name: "notes.csv", text: "a,b\n1,2" }], {});
  expect(mixed.errors).toEqual([{ file: "notes.csv", message: expect.stringMatching(/Missing columns/) }]);
  expect(mixed.trades.length).toBeGreaterThan(0);
});

it("suggests the account that was copied", () => {
  expect(suggestCopySources(trades, options({}))[0].account).toBe("Sim101");
});

describe.each([
  ["EVAL-A", 5_320_020],
  ["EVAL-B", 5_307_020],
])("%s, which really passed on May 8", (account, endingBalanceCents) => {
  it("can't be verified without the copied account", () => {
    const result = analyze(trades, options({ account }));
    expect(result.evaluation.verdict).toBe("unverifiable");
    expect(result.missing).toEqual([]);
  });

  it("finds the one trade the export lacks and sizes it like the others", () => {
    const { missing, borrowed } = analyze(trades, options({ account, copiedFrom: "Sim101" }));
    expect(missing).toHaveLength(1);
    // 10 contracts, $1,469.50 before fees, at this account's $1.04 a contract.
    expect(missing[0]).toMatchObject({
      tradingDay: "2026-05-08",
      netProfitCents: 145_910,
      peakMicro: 10,
      estimatedTrade: true,
    });
    expect(borrowed[0]).toEqual({ account: "Sim101", count: 17 });
    expect(borrowed.reduce((sum, { count }) => sum + count, 0)).toBe(27);
  });

  it("passes on the right day once the trade is confirmed", () => {
    const result = analyze(trades, options({ account, copiedFrom: "Sim101", endingBalanceCents }));
    expect(result).toMatchObject({ adjustedToBalance: true, unexplainedCents: 0 });
    expect(result.evaluation).toMatchObject({ verdict: "passed", estimated: true });
    expect(result.evaluation.pessimistic.passedOn?.tradingDay).toBe("2026-05-08");
    expect(result.evaluation.pessimistic.steps.at(-1)?.balanceCents).toBe(endingBalanceCents);
  });

  it("leaves the trade out when the user says it didn't happen", () => {
    const first = analyze(trades, options({ account, copiedFrom: "Sim101" }));
    const rejectedMissing = new Set(first.missing.map(missingKey));
    const result = analyze(
      trades,
      options({ account, copiedFrom: "Sim101", rejectedMissing, endingBalanceCents }),
    );
    expect(result.evaluation.verdict).toBe("unfinished");
    expect(result.adjustedToBalance).toBe(false);
    expect(result.unexplainedCents).toBeGreaterThan(160_000);
  });
});

it("doesn't stretch an estimate to fit a balance that is far off", () => {
  const result = analyze(trades, options({ copiedFrom: "Sim101", endingBalanceCents: 6_000_000 }));
  expect(result.adjustedToBalance).toBe(false);
  expect(result.missing[0].netProfitCents).toBe(145_910);
  expect(result.unexplainedCents).toBe(6_000_000 - 5_000_000 - 159_380 - 145_910);
});

it("estimates nothing from an account that wasn't being copied", () => {
  expect(analyze(trades, options({ copiedFrom: "SimORMS1a" })).missing).toEqual([]);
});
