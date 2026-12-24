import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { loadSampleReport } from "./sample-report";

describe("sample report", () => {
  it("shows the evaluation as it really ended", () => {
    const { analysis } = loadSampleReport();
    const { verdict, estimated, pessimistic } = analysis.evaluation;
    expect(verdict).toBe("passed");
    expect(estimated).toBe(true);
    expect(pessimistic.passedOn?.tradingDay).toBe("2026-05-08");
    expect(pessimistic.steps.at(-1)?.balanceCents).toBe(5_320_020);
    expect(analysis.unexplainedCents).toBe(0);
  });

  it("holds no real account or strategy names", () => {
    const [header, ...rows] = readFileSync("content/sample-report/trades.csv", "utf8").trim().split(/\r?\n/);
    const column = header.split(",").indexOf("Account");
    expect(new Set(rows.map((row) => row.split(",")[column]))).toEqual(
      new Set(["EVALUATION", "COPIED-FROM", "ALSO-COPIED"]),
    );
    expect(header).not.toMatch(/Strategy|Entry name|Exit name/);
  });
});
