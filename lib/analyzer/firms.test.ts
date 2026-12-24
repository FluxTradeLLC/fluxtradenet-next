import { expect, test } from "vitest";
import { fitTitle, groupByFirm, MAX_TITLE, shortName } from "./firms";
import { loadVisibleRules } from "./load-rules";

const accounts = loadVisibleRules();
const firms = groupByFirm(accounts);

test("every account has a short name of its own that fits a search result", () => {
  const titles = accounts.map((rules) => `${shortName(rules)} Rules`);
  expect(titles.filter((title) => title.length > MAX_TITLE)).toEqual([]);
  expect(new Set(titles).size).toBe(accounts.length);
});

test("firm pages can't take an account's address", () => {
  const slugs = firms.map(({ slug }) => slug);
  expect(new Set(slugs).size).toBe(firms.length);
  expect(accounts.filter(({ id }) => slugs.includes(id))).toEqual([]);
  expect(slugs).toContain("take-profit-trader");
});

test("every account is on its firm's page", () => {
  expect(firms.flatMap((firm) => firm.accounts)).toHaveLength(accounts.length);
});

test("a title takes the first ending that fits", () => {
  expect(fitTitle("Short", [" | FluxTrade"])).toBe("Short | FluxTrade");
  expect(fitTitle("x".repeat(50), [" and much more", " | Flux"])).toBe(`${"x".repeat(50)} | Flux`);
  expect(fitTitle("x".repeat(58), [" | FluxTrade"])).toBe("x".repeat(58));
});
