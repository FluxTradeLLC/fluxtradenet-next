import { describe, expect, it } from "vitest";
import { detectDateOrder, parseWallTime, tradingDay, wallToInstant } from "./time";

const ET = "America/New_York";
const rollover = { time: "18:00", timeZone: ET };
const instant = (text: string, zone: string) => wallToInstant(parseWallTime(text, "MDY")!, zone);
const iso = (text: string, zone: string) => new Date(instant(text, zone)).toISOString();

describe("parseWallTime", () => {
  it("handles midnight, noon and 24-hour times", () => {
    expect(parseWallTime("5/8/2026 12:00:05 AM", "MDY")).toMatchObject({ month: 5, day: 8, hour: 0 });
    expect(parseWallTime("5/8/2026 12:00:05 PM", "MDY")?.hour).toBe(12);
    expect(parseWallTime("5/8/2026 21:15:00", "DMY")).toMatchObject({ month: 8, day: 5, hour: 21 });
  });

  it("rejects impossible dates and times", () => {
    expect(parseWallTime("2/30/2026 9:00:00 AM", "MDY")).toBeNull();
    expect(parseWallTime("13/1/2026 9:00:00 AM", "MDY")).toBeNull();
    expect(parseWallTime("5/8/2026 13:00:00 PM", "MDY")).toBeNull();
    expect(parseWallTime("5/8/2026 9:75:00 AM", "MDY")).toBeNull();
  });
});

it("detects date order only when a date settles it", () => {
  expect(detectDateOrder(["12/16/2026 9:21:15 AM"])).toBe("MDY");
  expect(detectDateOrder(["16/12/2026 09:21:15"])).toBe("DMY");
  expect(detectDateOrder(["5/8/2026 9:31:26 AM"])).toBeNull();
});

describe("time zones", () => {
  it("applies the daylight saving offset for the date", () => {
    expect(iso("5/8/2026 9:31:26 AM", ET)).toBe("2026-05-08T13:31:26.000Z");
    expect(iso("12/16/2026 9:31:26 AM", ET)).toBe("2026-12-16T14:31:26.000Z");
    expect(iso("12/16/2026 8:31:26 AM", "America/Chicago")).toBe("2026-12-16T14:31:26.000Z");
  });

  it("resolves repeated and skipped hours predictably", () => {
    expect(iso("11/1/2026 1:30:00 AM", ET)).toBe("2026-11-01T05:30:00.000Z");
    expect(iso("3/8/2026 2:30:00 AM", ET)).toBe("2026-03-08T07:30:00.000Z");
  });
});

describe("tradingDay", () => {
  it.each([
    ["5/7/2026 5:59:59 PM", "2026-05-07"],
    ["5/7/2026 6:00:00 PM", "2026-05-08"],
    ["5/8/2026 1:00:00 AM", "2026-05-08"],
    ["5/10/2026 6:30:00 PM", "2026-05-11"], // Sunday evening is Monday
    ["12/31/2026 7:00:00 PM", "2027-01-01"],
  ])("assigns %s Eastern to %s", (text, day) => {
    expect(tradingDay(instant(text, ET), rollover)).toBe(day);
  });

  it("uses the rule's zone, not the export's", () => {
    expect(tradingDay(instant("5/7/2026 5:00:00 PM", "America/Chicago"), rollover)).toBe("2026-05-08");
    expect(tradingDay(instant("5/7/2026 4:59:59 PM", "America/Chicago"), rollover)).toBe("2026-05-07");
  });

  it("rejects a malformed rollover", () => {
    expect(() => tradingDay(0, { time: "6pm", timeZone: ET })).toThrow(/rollover/);
  });
});
