import { formatLongDay } from "./format";
import type { AccountRules } from "./rules";

export interface Firm {
  name: string;
  /** The last part of the firm page's address, next to its accounts' IDs. */
  slug: string;
  accounts: AccountRules[];
}

export const firmSlug = (name: string) =>
  name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

/** Groups accounts by firm, keeping their order. */
export function groupByFirm(rules: AccountRules[]): Firm[] {
  const firms = new Map<string, Firm>();
  for (const account of rules) {
    const firm = firms.get(account.firm) ?? { name: account.firm, slug: firmSlug(account.firm), accounts: [] };
    firm.accounts.push(account);
    firms.set(account.firm, firm);
  }
  return [...firms.values()];
}

/** Search results cut titles off at about this length. */
export const MAX_TITLE = 60;

/** Adds the first ending that fits. */
export const fitTitle = (title: string, endings: string[]) =>
  title + (endings.find((ending) => title.length + ending.length <= MAX_TITLE) ?? "");

const SHORTER: [RegExp, string][] = [
  [/ Trader Funding| Trading(?= \$)/, ""],
  [/\$(?=\d+K)/, ""],
  [/ \((Option \d|Gauntlet or legacy)\)/, ""],
  [/, bought before .*/, ""],
  [/ End-of-Day Trail|, end-of-day drawdown/, " EOD"],
  [/ Intraday Trail|, intraday drawdown/, " Intraday"],
  [/, trailing drawdown/, " Trailing"],
  [/, (\d+%) consistency/, " $1"],
  [/,? with daily (loss )?limit/i, " Daily Limit"],
  [/, no daily limit/, " No Daily Limit"],
  [/ Evaluation/, ""],
  [/, (\$[\d,]+) drawdown/, " $1 Drawdown"],
];

/** "Lucid 50K LucidDaily EOD 40% No Daily Limit", for where the full name is too long. */
export const shortName = ({ firm, accountName }: AccountRules) =>
  SHORTER.reduce((name, [pattern, short]) => name.replace(pattern, short), `${firm} ${accountName}`);

/** "on December 24, 2026", or the first and last day if they differ. */
export function checkedOn(accounts: AccountRules[]): string {
  const days = accounts.flatMap(({ lastVerified }) => lastVerified ?? []).sort();
  if (!days.length) return "";
  const [first, last] = [formatLongDay(days[0]), formatLongDay(days.at(-1)!)];
  return first === last ? `on ${last}` : `between ${first} and ${last}`;
}
