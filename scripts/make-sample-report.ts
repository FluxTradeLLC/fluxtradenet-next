/**
 * Writes the trades behind /analyzer/sample-report from real exports in
 * private/, with everything that could identify an account taken out.
 *
 *   npx vite-node scripts/make-sample-report.ts
 */
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import Papa from "papaparse";

const DIR = "private/analyzer-samples/";
/** Which accounts to keep, by prefix and last digits, and their new names. */
const NAMES: [RegExp, string][] = [
  [/^APEX.*046$/, "EVALUATION"],
  [/^Sim.*101$/, "COPIED-FROM"],
  [/^Sim.*102$/, "ALSO-COPIED"],
];
const KEPT = [
  "Trade number", "Instrument", "Account", "Market pos.", "Qty", "Entry price", "Exit price", "Entry time", "Exit time",
  "Profit", "Commission", "Clearing Fee", "Exchange Fee", "IP Fee", "NFA Fee", "MAE", "MFE",
];

const rows = readdirSync(DIR)
  .filter((name) => /2026-05-0[5-8]/.test(name))
  .sort()
  .flatMap((name) => Papa.parse<Record<string, string>>(readFileSync(DIR + name, "utf8"), { header: true }).data)
  .flatMap((row) => {
    const name = NAMES.find(([pattern]) => pattern.test(row.Account ?? ""))?.[1];
    return name ? [{ ...row, Account: name }] : [];
  });
writeFileSync("content/sample-report/trades.csv", Papa.unparse(rows, { columns: KEPT }) + "\n");
console.log(`${rows.length} rows`);
