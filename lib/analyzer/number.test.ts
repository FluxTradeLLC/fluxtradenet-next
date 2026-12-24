import { describe, expect, it } from "vitest";
import { parseNumber, toCents } from "./number";

describe("parseNumber", () => {
  it.each([
    ["$13.60", 13.6, "$"],
    ["($51.90)", -51.9, "$"],
    ["$1,234.50", 1234.5, "$"],
    ["($1,234,567.89)", -1234567.89, "$"],
    ["$51412.30", 51412.3, "$"],
    ["-$5.00", -5, "$"],
    ["$-5.00", -5, "$"],
    ["-7.25", -7.25, null],
    [".5", 0.5, null],
    ["($0.00)", 0, "$"],
  ])("reads %s", (text, value, symbol) => {
    expect(parseNumber(text)).toEqual({ value, symbol });
  });

  it.each(["", "abc", "$", "1.234,56", "1,23", "12%", "(-5)", "1e5", "110'16"])(
    "rejects %j instead of guessing",
    (text) => expect(parseNumber(text)).toBeNull(),
  );
});

it("rounds to whole cents without floating point drift", () => {
  expect(toCents(1.005)).toBe(101);
  expect(toCents(-51.9)).toBe(-5190);
  expect(toCents(0.1 + 0.2)).toBe(30);
  expect(Object.is(toCents(-0.001), 0)).toBe(true);
});
