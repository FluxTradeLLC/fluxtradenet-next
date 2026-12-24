import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { parseRules, type AccountRules } from "./rules";

export const RULES_DIR = join(process.cwd(), "content", "prop-rules");

/**
 * Reads and validates every rule file, throwing on the first bad one. Names
 * starting with "_" are ignored. Server and build only.
 */
export function loadAllRules(dir = RULES_DIR): AccountRules[] {
  return readdirSync(dir)
    .filter((name) => name.endsWith(".json") && !name.startsWith("_"))
    .sort()
    .map((name) => {
      let json: unknown;
      try {
        json = JSON.parse(readFileSync(join(dir, name), "utf8"));
      } catch (error) {
        throw new Error(`Rule file ${name} is not valid JSON: ${(error as Error).message}`);
      }
      return parseRules(json, name);
    });
}

/**
 * The rules the site offers, by firm and size. In development, drafts are
 * offered too, so an unfinished file can be tried. They never ship.
 */
export function loadSiteRules(dir = RULES_DIR, drafts = process.env.NODE_ENV === "development"): AccountRules[] {
  const visible = loadVisibleRules(dir);
  const ids = new Set(visible.map((rules) => rules.id));
  const unfinished = drafts
    ? loadAllRules(dir).filter((rules) => rules.status === "draft" && !ids.has(rules.id))
    : [];
  return [...visible, ...unfinished].sort(
    (a, b) =>
      a.firm.localeCompare(b.firm) ||
      // Numeric, so that $25K comes before $100K.
      a.accountName.localeCompare(b.accountName, "en-US", { numeric: true }),
  );
}

/** The newest version of each account that visitors may see. */
export function loadVisibleRules(dir = RULES_DIR): AccountRules[] {
  const latest = new Map<string, AccountRules>();
  for (const rules of loadAllRules(dir)) {
    if (rules.status === "draft") continue;
    const current = latest.get(rules.id);
    if (!current || rules.version > current.version) latest.set(rules.id, rules);
  }
  return [...latest.values()];
}
