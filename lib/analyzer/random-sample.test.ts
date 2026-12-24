import { expect, it } from "vitest";
import { analyze, loadFiles } from "./analyze";
import { loadSiteRules } from "./load-rules";
import { randomSample } from "./random-sample";

it("makes a different, fully readable export every time, with varied results", () => {
  const rules = loadSiteRules(undefined, false).find((candidate) => candidate.id === "topstep-50k")!;
  const texts = new Set<string>();
  const verdicts = new Set<string>();
  for (let i = 0; i < 150; i++) {
    const text = randomSample();
    texts.add(text);
    const loaded = loadFiles([{ name: "sample", text }], {});
    expect(loaded.errors).toEqual([]);
    expect(loaded.skipped).toEqual([]);
    expect(loaded.questions).toEqual([]);
    expect(loaded.warnings).toEqual([]);
    expect(loaded.accounts).toMatchObject([{ account: "MADE-UP-SAMPLE", excursions: "ok" }]);
    const { evaluation } = analyze(loaded.trades, {
      account: "MADE-UP-SAMPLE",
      timeZone: "America/New_York",
      rules,
      copiedFrom: null,
      rejectedMissing: new Set(),
      endingBalanceCents: null,
    });
    verdicts.add(evaluation.verdict);
  }
  expect(texts.size).toBe(150);
  expect(verdicts).toContain("failed");
  expect(verdicts.size).toBeGreaterThan(1);
});
