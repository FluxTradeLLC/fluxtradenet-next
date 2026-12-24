import { expect, test } from "vitest";
import { testRules } from "./__fixtures__/test-rules";
import { similarAccounts } from "./similar-accounts";

const variant = (id: string, changes: Partial<typeof testRules>) => ({ ...testRules, id, ...changes });

test("lists the firm's accounts of the same size, closest first, with what differs", () => {
  const far = variant("far", { profitTarget: 4_000_00, dailyLossLimit: null });
  const near = variant("near", { profitTarget: 4_000_00 });
  const others = [
    testRules,
    far,
    near,
    variant("bigger", { startingBalance: 100_000_00 }),
    variant("elsewhere", { firm: "Another Firm" }),
  ];
  const found = similarAccounts(testRules, others);
  expect(found.map(({ rules }) => rules.id)).toEqual(["near", "far"]);
  expect(found[0].differences).toEqual([{ name: "Profit target", here: "$3,000", there: "$4,000" }]);
  expect(similarAccounts(testRules, others, 1)).toHaveLength(1);
});
