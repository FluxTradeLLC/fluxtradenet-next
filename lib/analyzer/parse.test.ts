import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { assignTimes, findOverlaps, parseNinjaTraderCsv } from ".";
import type { ParseAnswers, ParseSuccess } from "./types";

const HEADER =
  "Trade number,Instrument,Account,Strategy,Market pos.,Qty,Entry price,Exit price,Entry time,Exit time,Entry name,Exit name,Profit,Cum. net profit,Commission,Clearing Fee,Exchange Fee,IP Fee,NFA Fee,MAE,MFE,ETD,Bars,";

const BASE: Record<string, string> = {
  "Trade number": "1",
  Instrument: "MNQ 12-26",
  Account: "A",
  "Market pos.": "Long",
  Qty: "2",
  "Entry price": "26700.00",
  "Exit price": "26710.00",
  "Entry time": "12/16/2026 9:30:00 AM",
  "Exit time": "12/16/2026 9:31:00 AM",
  Profit: "$36.60",
  Commission: "$3.40",
  "Clearing Fee": "$0.00",
  "Exchange Fee": "$0.00",
  "IP Fee": "$0.00",
  "NFA Fee": "$0.00",
  MAE: "$10.00",
  MFE: "$50.00",
};

function csv(...rows: Record<string, string>[]): string {
  const columns = HEADER.split(",");
  const lines = rows.map((row, i) => {
    const cells: Record<string, string> = { ...BASE, "Trade number": String(i + 1), ...row };
    return columns
      .map((name) => cells[name] ?? "")
      .map((cell) => (cell.includes(",") ? `"${cell}"` : cell))
      .join(",");
  });
  return [HEADER, ...lines].join("\r\n") + "\r\n";
}

function parse(text: string, answers?: ParseAnswers): ParseSuccess {
  const result = parseNinjaTraderCsv(text, answers);
  if (!result.ok) throw new Error(result.error);
  return result;
}

const fixture = (date: string) =>
  readFileSync(new URL(`./__fixtures__/${date}.csv`, import.meta.url), "utf8");
const codes = (result: ParseSuccess) => result.warnings.map((warning) => warning.code);
const net = (result: ParseSuccess, account: string) =>
  result.trades
    .filter((trade) => trade.account === account)
    .reduce((sum, trade) => sum + trade.netProfitCents!, 0);

describe("real exports", () => {
  it.each([
    ["2026-05-05", 79, null],
    ["2026-05-06", 182, null],
    ["2026-05-07", 184, null],
    ["2026-05-08", 166, 9],
    ["2026-12-10", 40, 8],
    ["2026-12-11", 1, 1],
    ["2026-12-16", 25, 4],
  ])("reads every row of %s with nothing left to ask", (date, trades, accounts) => {
    const result = parse(fixture(date));
    expect(result.trades).toHaveLength(trades);
    if (accounts) expect(result.accounts).toHaveLength(accounts);
    expect(result.skipped).toEqual([]);
    expect(result.questions).toEqual([]);
    expect(result.detected.profitUnit).toBe("currency");
    expect(result.detected.profitBasis).toBe("netOfAllFees");
    expect(codes(result)).not.toContain("priceProfitMismatch");
    expect(codes(result)).not.toContain("excursionsInconsistent");
  });

  it("matches the evaluation accounts' net profit without subtracting fees twice", () => {
    const result = parse(fixture("2026-05-08"));
    expect(net(result, "EVAL-A")).toBe(8860);
    expect(net(result, "EVAL-B")).toBe(8110);
  });

  it("flags the evaluation accounts' MAE/MFE as placeholders, and only theirs", () => {
    const result = parse(fixture("2026-05-08"));
    const placeholder = result.accounts.filter((a) => a.excursions === "placeholder");
    expect(placeholder.map((a) => a.account)).toEqual(["EVAL-A", "EVAL-B"]);
    const evals = result.trades.filter((t) => t.account.startsWith("EVAL"));
    expect(evals.every((t) => t.maeCents === null && t.mfeCents === null)).toBe(true);
    for (const date of ["2026-12-10", "2026-12-11", "2026-12-16"]) {
      expect(parse(fixture(date)).accounts.every((a) => a.excursions === "ok")).toBe(true);
    }
  });

  it("orders trades by exit time and assigns the trading day", () => {
    const { trades } = parse(fixture("2026-05-08"));
    const timed = assignTimes(trades, "America/New_York", {
      time: "18:00",
      timeZone: "America/New_York",
    });
    expect(timed.every((t, i) => i === 0 || timed[i - 1].exitMs <= t.exitMs)).toBe(true);
    expect(new Set(timed.map((t) => t.tradingDay))).toEqual(new Set(["2026-05-08"]));
  });

  it("finds the overlapping evaluation trades", () => {
    const { trades } = parse(fixture("2026-05-08"));
    const overlaps = findOverlaps(trades);
    const numbers = trades
      .filter((t) => t.account === "EVAL-A" && overlaps.has(t))
      .map((t) => t.tradeNumber);
    expect(numbers).toEqual(["154", "155", "157", "158"]);
  });
});

describe("commission", () => {
  const amounts = (result: ParseSuccess) => {
    const { grossProfitCents, netProfitCents } = result.trades[0];
    return [grossProfitCents, netProfitCents];
  };

  it("detects profit that already includes commission", () => {
    const result = parse(csv({}));
    expect(result.detected.profitBasis).toBe("netOfAllFees");
    expect(amounts(result)).toEqual([4000, 3660]);
  });

  it("detects profit before commission", () => {
    const result = parse(csv({ Profit: "$40.00" }));
    expect(result.detected.profitBasis).toBe("gross");
    expect(amounts(result)).toEqual([4000, 3660]);
  });

  it("detects profit that includes commission but not the other fees", () => {
    const result = parse(csv({ "Exchange Fee": "$1.00" }));
    expect(result.detected.profitBasis).toBe("netOfCommission");
    expect(amounts(result)).toEqual([4000, 3560]);
  });

  it("asks when the contract is unknown, then uses the answer", () => {
    const text = csv({ Instrument: "ZZZ 12-26" });
    const result = parse(text);
    expect(result.questions).toEqual([{ kind: "profitBasis" }]);
    expect(amounts(result)).toEqual([null, null]);
    expect(amounts(parse(text, { profitBasis: "gross" }))).toEqual([3660, 3320]);
  });

  it("asks when the prices contradict every option", () => {
    expect(parse(csv({ Profit: "$99.00" })).questions).toEqual([{ kind: "profitBasis" }]);
  });

  it("warns about trades with no commission", () => {
    expect(codes(parse(csv({ Profit: "$40.00", Commission: "$0.00" })))).toContain("zeroFees");
  });
});

describe("units", () => {
  const bare = { Profit: "10", MAE: "2.5", MFE: "12.5" };

  it("asks when amounts have no currency symbol", () => {
    const result = parse(csv(bare));
    expect(result.questions).toEqual([{ kind: "profitUnit" }, { kind: "excursionUnit" }]);
    expect(result.trades[0].netProfitCents).toBeNull();
  });

  it("converts points and ticks, and says the result is unverified", () => {
    const points = parse(csv(bare), { profitUnit: "points", excursionUnit: "points" });
    expect(points.questions).toEqual([]);
    expect(points.trades[0]).toMatchObject({
      grossProfitCents: 4000,
      netProfitCents: 3660,
      maeCents: 1000,
      mfeCents: 5000,
    });
    expect(codes(points)).toContain("unverifiedUnitConversion");

    const ticks = parse(csv({ Profit: "40", MAE: "10", MFE: "50" }), {
      profitUnit: "ticks",
      excursionUnit: "ticks",
    });
    expect(ticks.trades[0]).toMatchObject({ maeCents: 1000, mfeCents: 5000 });
  });

  it("asks for the point value of an unknown contract", () => {
    const text = csv({ ...bare, Instrument: "ZZZ 12-26" });
    const answers: ParseAnswers = { profitUnit: "points", excursionUnit: "points" };
    expect(parse(text, answers).questions).toEqual([{ kind: "pointValue", instruments: ["ZZZ"] }]);
    const answered = parse(text, {
      ...answers,
      contracts: { ZZZ: { pointValue: 10, tickSize: 0.5 } },
    });
    expect(answered.questions).toEqual([]);
    expect(answered.trades[0].grossProfitCents).toBe(20000);
  });

  it("reads thousands separators", () => {
    const result = parse(
      csv({ Qty: "100", Profit: "$1,830.00", Commission: "$170.00", MAE: "$1,000.00", MFE: "$2,500.00" }),
    );
    expect(result.trades[0]).toMatchObject({ netProfitCents: 183000, mfeCents: 250000 });
  });
});

describe("MAE and MFE", () => {
  it("reports missing columns and missing cells", () => {
    expect(parse(csv({ MAE: "", MFE: "" })).accounts[0].excursions).toBe("missing");
    const partial = parse(csv({}, { MAE: "" }));
    expect(partial.accounts[0].excursions).toBe("partial");
    expect(partial.trades[1].maeCents).toBeNull();
  });

  it("flags a trade that closed beyond its own MFE", () => {
    expect(codes(parse(csv({ MFE: "$5.00" })))).toContain("excursionsInconsistent");
  });
});

describe("skipped rows", () => {
  it.each([
    [{ "Market pos.": "Flat" }, /Direction "Flat"/],
    [{ Qty: "1.5" }, /Quantity "1.5"/],
    [{ Qty: "0" }, /Quantity "0"/],
    [{ "Entry time": "soon" }, /Entry time "soon"/],
    [{ "Exit time": "12/16/2026 9:00:00 AM" }, /before entry/],
    [{ Profit: "" }, /Profit ""/],
    [{ Profit: "1.234,56" }, /Profit "1.234,56"/],
    [{ MAE: "n/a" }, /MAE "n\/a"/],
    [{ Account: "" }, /Account is blank/],
  ])("explains %j", (row, reason) => {
    const result = parse(csv({}, row));
    expect(result.trades).toHaveLength(1);
    expect(result.skipped).toHaveLength(1);
    expect(result.skipped[0].line).toBe(3);
    expect(result.skipped[0].reason).toMatch(reason);
  });

  it("reports duplicates and short rows, and ignores blank lines", () => {
    const text = csv({}, { "Trade number": "1" }) + "\r\nTotal,1\r\n";
    const result = parse(text);
    expect(result.trades).toHaveLength(1);
    expect(result.skipped.map((row) => row.line)).toEqual([3, 5]);
    expect(result.skipped[0].reason).toMatch(/duplicate/);
    expect(result.skipped[1].reason).toMatch(/Expected 24 columns but found 2/);
  });
});

describe("file problems", () => {
  it("rejects files that are not a Trades export", () => {
    expect(parseNinjaTraderCsv("")).toMatchObject({ ok: false });
    expect(parseNinjaTraderCsv(HEADER)).toMatchObject({ ok: false, error: /no trades/ });
    expect(parseNinjaTraderCsv("a,b\n1,2")).toMatchObject({ ok: false, error: /Missing columns/ });
  });

  it("accepts a byte order mark", () => {
    expect(parse(`\uFEFF${csv({})}`).trades).toHaveLength(1);
  });

  it("warns when it has to assume the date order", () => {
    const dates = { "Entry time": "5/8/2026 9:30:00 AM", "Exit time": "5/8/2026 9:31:00 AM" };
    const assumed = parse(csv(dates));
    expect(codes(assumed)).toContain("dateOrderAssumed");
    expect(assumed.trades[0].entryTime).toMatchObject({ month: 5, day: 8 });
    const answered = parse(csv(dates), { dateOrder: "DMY" });
    expect(codes(answered)).not.toContain("dateOrderAssumed");
    expect(answered.trades[0].entryTime).toMatchObject({ month: 8, day: 5 });
  });
});

describe("overlaps", () => {
  const at = (start: string, end: string, account = "A") => ({
    Account: account,
    "Entry time": `12/16/2026 9:${start} AM`,
    "Exit time": `12/16/2026 9:${end} AM`,
  });
  const lines = (...rows: Record<string, string>[]) =>
    [...findOverlaps(parse(csv(...rows)).trades)].map((trade) => trade.line).sort();

  it("flags trades open together, including inside a longer trade", () => {
    expect(lines(at("30:00", "40:00"), at("31:00", "32:00"), at("35:00", "36:00"))).toEqual([2, 3, 4]);
  });

  it("ignores reversals and other accounts", () => {
    expect(lines(at("30:00", "31:00"), at("31:00", "32:00"))).toEqual([]);
    expect(lines(at("30:00", "31:00"), at("30:00", "31:00", "B"))).toEqual([]);
  });

  it("flags an instant fill that starts with a longer trade", () => {
    expect(lines(at("30:00", "30:00"), at("30:00", "31:00"))).toEqual([2, 3]);
  });
});
