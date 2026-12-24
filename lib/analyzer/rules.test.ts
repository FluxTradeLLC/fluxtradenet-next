import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, it } from "vitest";
import { loadAllRules, loadVisibleRules, RULES_DIR } from "./load-rules";
import { parseRules } from "./rules";

const FILE = "test-firm-50k.v1.json";
const test = () => JSON.parse(readFileSync(new URL(`./__fixtures__/${FILE}`, import.meta.url), "utf8"));
const sourced = {
  status: "public",
  sourceUrl: "https://example.com/rules",
  lastVerified: "2026-01-02",
  effectiveDate: "2026-01-01",
};

it("loads every shipped rule file, in cents", () => {
  const all = loadAllRules();
  expect(all.find((rules) => rules.id === "topstep-50k")).toMatchObject({
    startingBalance: 5_000_000,
    drawdown: { amount: 200_000 },
  });
});

it("rejects the unfinished template", () => {
  const template = JSON.parse(readFileSync(join(RULES_DIR, "_template.json"), "utf8"));
  expect(() => parseRules(template, "firm-name-account.v1.json")).toThrow(/startingBalance/);
});

it("accepts a public file only with its source and dates", () => {
  expect(parseRules({ ...test(), ...sourced }, FILE).status).toBe("public");
  for (const key of ["sourceUrl", "lastVerified"]) {
    expect(() => parseRules({ ...test(), ...sourced, [key]: null }, FILE)).toThrow(key);
  }
});

it.each([
  ["an unknown field", { profitTaget: 1 }, /profitTaget/],
  ["fractions of a cent", { profitTarget: 10.005 }, /whole cents/],
  ["an unknown time zone", { sessionRollover: { time: "18:00", timeZone: "EST5" } }, /time zone/],
  ["a future check date", { ...sourced, lastVerified: "2999-01-01" }, /future/],
])("rejects %s", (_name, change, message) => {
  expect(() => parseRules({ ...test(), ...change }, FILE)).toThrow(message);
});

it("requires the file name to match the id and version", () => {
  expect(() => parseRules({ ...test(), version: 2 }, FILE)).toThrow(/test-firm-50k\.v2\.json/);
});

it("shows the newest version that isn't a draft", () => {
  const dir = mkdtempSync(join(tmpdir(), "rules-"));
  const write = (version: number, status: string) =>
    writeFileSync(
      join(dir, `test-firm-50k.v${version}.json`),
      JSON.stringify({ ...test(), ...sourced, version, status }),
    );
  write(1, "public");
  write(2, "public");
  write(3, "draft");
  expect(loadVisibleRules(dir).map((rules) => rules.version)).toEqual([2]);
});
