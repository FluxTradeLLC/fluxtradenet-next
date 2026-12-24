import { describe, expect, it } from "vitest";
import { fingerprint, packReport, unpackReport } from "./report-file";
import { EMPTY_STATE, type AnalyzerState } from "./state";

const state: AnalyzerState = {
  ...EMPTY_STATE,
  files: [
    { name: "a.csv", text: "Größe €, one".repeat(5000) },
    { name: "b.csv", text: "two" },
  ],
  account: "ACCOUNT",
  timeZone: "America/New_York",
  rejectedMissing: new Set(["1-2-long"]),
  endingBalance: "53,200.20",
};

describe("report files", () => {
  it("come back exactly as they were saved", async () => {
    const packed = await packReport(state);
    expect(packed!.length).toBeLessThan(2000);
    expect(await unpackReport(packed!)).toEqual(state);
  });

  it("are refused when too big for the server", async () => {
    const random = Array.from({ length: 200_000 }, () => crypto.randomUUID()).join("");
    expect(await packReport({ ...state, files: [{ name: "big.csv", text: random }] })).toBeNull();
  });

  it("are refused when damaged or in an unknown format", async () => {
    await expect(unpackReport(btoa("not gzip"))).rejects.toThrow();
    await expect(unpackReport("%%%")).rejects.toThrow();
  });
});

describe("fingerprint", () => {
  it("depends on the account and trades, not on settings or file order", async () => {
    const original = await fingerprint("ACCOUNT", state);
    expect(original).toMatch(/^[0-9a-f]{64}$/);
    const resettled = { ...state, timeZone: "UTC", files: [...state.files].reverse() };
    expect(await fingerprint("ACCOUNT", resettled)).toBe(original);
    expect(await fingerprint("OTHER", state)).not.toBe(original);
    expect(await fingerprint("ACCOUNT", { ...state, files: [state.files[0]] })).not.toBe(original);
  });
});
