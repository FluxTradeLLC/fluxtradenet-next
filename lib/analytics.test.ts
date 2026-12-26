import { describe, expect, it } from "vitest";
import { cleanUrl, isSafeEntry } from "./analytics";

const SITE = "https://www.fluxtrade.net";

describe("cleanUrl", () => {
  it.each([
    ["/analyzer?report=abc&session_id=cs_live_1", "/analyzer"],
    ["/payment/success?session_id=cs_live_1", "/payment/success"],
    ["/analyzer/reports#access=secret", "/analyzer/reports"],
    ["/analyzer/shared#report=secret", "/analyzer/shared"],
    ["/signin?redirect_url=%2Fanalyzer%3Freport%3Dabc", "/signin"],
    ["/blog?utm_source=x&token=secret&gclid=1", "/blog?utm_source=x&gclid=1"],
    ["/analyzer?rules=topstep-50k", "/analyzer?rules=topstep-50k"],
  ])("cleans %s", (from, to) => {
    expect(cleanUrl(SITE + from)).toBe(SITE + to);
  });

  it("gives nothing for an empty referrer", () => {
    expect(cleanUrl("")).toBe("");
  });
});

describe("isSafeEntry", () => {
  it.each(["gtm.historyChange", "gtm.historyChange-v2", "gtm.formInteract", "gtm.formSubmit", "gtm.somethingNew"])(
    "drops %s",
    (event) => expect(isSafeEntry({ event })).toBe(false),
  );

  it.each(["gtm.js", "gtm.dom", "gtm.load", "gtm.scrollDepth", "gtm.linkClick"])("keeps %s", (event) =>
    expect(isSafeEntry({ event })).toBe(true),
  );

  it("keeps our own commands", () => {
    expect(isSafeEntry(["event", "page_view", {}])).toBe(true);
  });
});
