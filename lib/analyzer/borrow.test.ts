import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { borrowExcursions, rankCopySources } from "./borrow";
import { combineTrades } from "./combine";
import { evaluate } from "./engine";
import { testRules } from "./__fixtures__/test-rules";
import { parseNinjaTraderCsv } from "./parse";
import { mergePositions, type Position } from "./positions";
import { assignTimes } from "./time";

/** The test rules with only a $2,000 intraday trail that never stops. */
const intraday = {
  ...testRules,
  drawdown: { ...testRules.drawdown, amount: 200_000, floorStopsAt: null },
  dailyLossLimit: null,
  consistency: null,
  minTradingDays: 0,
  maxContracts: null,
};

const trades = combineTrades(
  ["2026-05-05", "2026-05-06", "2026-05-07", "2026-05-08"].map((date) => {
    const file = new URL(`./__fixtures__/${date}.csv`, import.meta.url);
    const result = parseNinjaTraderCsv(readFileSync(file, "utf8"));
    if (!result.ok) throw new Error(result.error);
    return result.trades;
  }),
).trades;
const positionsOf = (account: string) =>
  mergePositions(
    assignTimes(
      trades.filter((trade) => trade.account === account),
      "America/New_York",
      intraday.sessionRollover,
    ),
  );
const source = (account: string) => ({ account, positions: positionsOf(account) });
const borrowed = (positions: Position[]) => positions.filter((p) => p.borrowedFrom).length;

describe.each(["EVAL-A", "EVAL-B"])("%s, traded by a copier", (account) => {
  const own = positionsOf(account);

  it("ranks the account with the same sizes first", () => {
    const others = ["Sim102", "Sim101", "SimORMS1a", "EVAL-A", "EVAL-B"].filter((a) => a !== account);
    const ranked = rankCopySources(own, others.map(source));
    expect(ranked[0]).toEqual({ account: "Sim101", matched: 17, sameSize: 17 });
    expect(ranked[1]).toEqual({ account: "Sim102", matched: 27, sameSize: 0 });
    // The other evaluation has placeholders too, so it has nothing to lend.
    expect(ranked.map((match) => match.account)).not.toContain(account === "EVAL-A" ? "EVAL-B" : "EVAL-A");
  });

  it("stays unverifiable while some trades have no match", () => {
    const partly = borrowExcursions(own, [source("Sim101")]);
    expect(borrowed(partly)).toBe(17);
    expect(evaluate(partly, intraday).verdict).toBe("unverifiable");
  });

  it("gives a labeled estimate once every trade is matched", () => {
    const all = borrowExcursions(own, [source("Sim101"), source("Sim102")]);
    expect(borrowed(all)).toBe(27);
    expect(all.filter((p) => p.borrowedFrom === "Sim101")).toHaveLength(17);
    const result = evaluate(all, intraday);
    expect(result.verdict).toBe("unfinished");
    expect(result.estimated).toBe(true);
    expect(result.explanation).toMatch(/estimated.*Sim101 and Sim102/);
  });
});

describe("matching", () => {
  // The first position is one long trade with a real counterpart in Sim101.
  const target = positionsOf("EVAL-A")[0];
  const original = positionsOf("Sim101").find(
    (p) => Math.abs(p.entryMs - target.entryMs) <= 3000 && p.direction === target.direction,
  )!;
  const lend = (change: Partial<Position>) =>
    borrowExcursions([target], [{ account: "S", positions: [{ ...original, ...change }] }])[0];
  const resize = (contracts: number) => ({ contracts });

  it("scales by contract count", () => {
    const size = target.trades[0].quantity;
    const change = { maeCents: 100_000, mfeCents: 200_000 };
    expect(lend({ ...change, ...resize(size) })).toMatchObject(change);
    expect(lend({ ...change, ...resize(size * 2) })).toMatchObject({
      maeCents: 50_000,
      mfeCents: 100_000,
    });
  });

  it("never reports a worst point better than the trade's own close", () => {
    const gross = target.trades[0].grossProfitCents!;
    expect(gross).toBeLessThan(0);
    expect(lend({ maeCents: 0, mfeCents: 0 }).maeCents).toBe(-gross);
  });

  it.each<[string, Partial<Position>]>([
    ["direction", { direction: target.direction === "long" ? "short" : "long" }],
    ["contract", { instruments: ["NQ JUN26"] }],
    ["entry time", { entryMs: target.entryMs - 3001 }],
    ["exit time", { exitMs: target.exitMs + 3001 }],
    ["missing MAE", { maeCents: null }],
  ])("rejects a different or unusable %s", (_name, change) => {
    expect(lend(change).borrowedFrom).toBeNull();
  });

  it("lends each original only once", () => {
    const twin = { ...target };
    const result = borrowExcursions([target, twin], [{ account: "S", positions: [original] }]);
    expect(borrowed(result)).toBe(1);
  });

  it("leaves an account's real values alone", () => {
    const real = { ...target, maeCents: 1, mfeCents: 2 };
    expect(borrowExcursions([real], [{ account: "S", positions: [original] }])[0]).toBe(real);
  });
});
