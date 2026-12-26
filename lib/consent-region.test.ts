import { describe, expect, it } from "vitest";
import visitorCountry from "../netlify/edge-functions/visitor-country";
import { mustAskFirst } from "./consent-region";

describe("mustAskFirst", () => {
  it.each(["DE", "FR", "IE", "GB", "NO", "CH", "RE"])("asks in %s", (country) => {
    expect(mustAskFirst(country)).toBe(true);
  });

  it.each(["US", "CA", "AU", "IN"])("doesn't ask in %s", (country) => {
    expect(mustAskFirst(country)).toBe(false);
  });

  it.each([null, undefined, "", "us", "UNKNOWN", 1])("asks when the country is %s", (country) => {
    expect(mustAskFirst(country)).toBe(true);
  });
});

describe("visitor-country", () => {
  const ask = (context: Parameters<typeof visitorCountry>[1]) =>
    visitorCountry(new Request("https://www.fluxtrade.net/visitor-country"), context);

  it("gives the country code, and never to a shared cache", async () => {
    const response = ask({ geo: { country: { code: "US" } } });
    expect(await response.json()).toEqual({ country: "US" });
    expect(response.headers.get("Cache-Control")).toContain("private");
  });

  it("gives null when Netlify doesn't know", async () => {
    expect(await ask({}).json()).toEqual({ country: null });
  });
});
