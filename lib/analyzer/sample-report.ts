import { readFileSync } from "node:fs";
import { join } from "node:path";
import { analyze, loadFiles } from "./analyze";
import { parseRules } from "./rules";

const TIME_ZONE = "America/New_York";

/** The size, target and drawdown of the real evaluation. No firm's rules are quoted. */
const RULES = parseRules(
  {
    schemaVersion: 1,
    id: "sample-50k",
    version: 1,
    status: "draft",
    firm: "Sample evaluation",
    accountName: "$50,000 account",
    startingBalance: 50000,
    profitTarget: 3000,
    breachWhen: "atOrBelow",
    drawdown: { type: "intradayTrailing", amount: 2000, floorStopsAt: null, includesUnrealized: true },
    dailyLossLimit: null,
    consistency: null,
    minTradingDays: 0,
    maxContracts: null,
    timeLimit: null,
    sessionRollover: { time: "17:00", timeZone: TIME_ZONE },
    sourceUrl: null,
    lastVerified: null,
    effectiveDate: null,
    notes: "Simplified rules for the sample report.",
  },
  "sample-50k.v1.json",
);

/** Works out the sample report from its trades, with the same code as a real one. */
export function loadSampleReport() {
  const text = readFileSync(join(process.cwd(), "content", "sample-report", "trades.csv"), "utf8");
  const { trades } = loadFiles([{ name: "trades.csv", text }], {});
  const analysis = analyze(trades, {
    account: "EVALUATION",
    timeZone: TIME_ZONE,
    rules: RULES,
    copiedFrom: "COPIED-FROM",
    rejectedMissing: new Set(),
    // The balance the trader saw when the evaluation ended.
    endingBalanceCents: 5_320_020,
  });
  return { analysis, rules: RULES, timeZone: TIME_ZONE };
}
