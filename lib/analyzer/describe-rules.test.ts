import { copyFileSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test } from "vitest";
import { describeRules, ruleExamples } from "./describe-rules";
import { testRules } from "./__fixtures__/test-rules";
import { loadSiteRules } from "./load-rules";

const value = (rules: typeof testRules, name: string) => describeRules(rules).find((fact) => fact.name === name)!.value;
const example = (rules: typeof testRules, title: RegExp) => ruleExamples(rules).find((item) => title.test(item.title))?.text;

test("describes each rule with the file's own numbers", () => {
  expect(value(testRules, "Profit target")).toBe("$3,000");
  expect(value(testRules, "Maximum drawdown")).toBe("$2,500, trailing your highest open profit");
  expect(value(testRules, "Maximum contracts")).toBe("5 standard or 50 micro");
  expect(value(testRules, "Next trading day starts")).toBe("6 PM New York time");
  expect(value({ ...testRules, dailyLossLimit: null }, "Daily loss limit")).toBe("None");
});

test("works out the drawdown examples", () => {
  // Peak 51,250, less 2,500, is 48,750.
  expect(example(testRules, /drawdown/)).toContain("rises to $48,750 at that moment");
  expect(example(testRules, /drawdown/)).toContain("leave $1,250 of room instead of $2,500");
  const early = { ...testRules, drawdown: { ...testRules.drawdown, floorStopsAt: 48_000_00 } };
  expect(example(early, /drawdown/)).toContain("rises to $48,000 at that moment");
  const fixed = { ...testRules, drawdown: { ...testRules.drawdown, type: "static" as const, floorStopsAt: null } };
  expect(example(fixed, /drawdown/)).toBe("The floor is $47,500, and it never moves, however much you make first.");
});

test("works out the consistency example", () => {
  // 30% of 3,000 is 900. A best day of 1,500 needs 1,500 / 0.3 = 5,000.
  expect(example(testRules, /consistency/)).toContain("at most $900");
  expect(example(testRules, /consistency/)).toContain("$5,000 in total profit");
  expect(example({ ...testRules, consistency: null }, /consistency/)).toBeUndefined();
});

test("drafts are only offered in development", () => {
  const dir = mkdtempSync(join(tmpdir(), "rules-"));
  copyFileSync(new URL("./__fixtures__/test-firm-50k.v1.json", import.meta.url), join(dir, "test-firm-50k.v1.json"));
  expect(loadSiteRules(dir, false)).toEqual([]);
  expect(loadSiteRules(dir, true)).toHaveLength(1);
});
