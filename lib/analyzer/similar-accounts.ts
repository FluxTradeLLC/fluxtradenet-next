import { describeRules } from "./describe-rules";
import type { AccountRules } from "./rules";

export interface SimilarAccount {
  rules: AccountRules;
  /** Each rule that isn't the same, as this account has it and as the similar one does. */
  differences: { name: string; here: string; there: string }[];
}

/** The firm's other accounts of the same size, closest rules first. */
export function similarAccounts(rules: AccountRules, all: AccountRules[], limit = 5): SimilarAccount[] {
  const own = describeRules(rules);
  return all
    .filter(
      ({ id, firm, startingBalance }) =>
        id !== rules.id && firm === rules.firm && startingBalance === rules.startingBalance,
    )
    .map((other) => {
      const theirs = describeRules(other);
      return {
        rules: other,
        differences: own.flatMap(({ name, value }, index) =>
          theirs[index].value === value ? [] : [{ name, here: value, there: theirs[index].value }],
        ),
      };
    })
    .sort((a, b) => a.differences.length - b.differences.length)
    .slice(0, limit);
}
