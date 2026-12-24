import Papa from "papaparse";
import { CONTRACTS, rootSymbol } from "./contracts";
import { parseNumber, toCents, type ParsedNumber } from "./number";
import { detectDateOrder, parseWallTime, wallToUtcMs } from "./time";
import type {
  AccountSummary,
  Cents,
  ContractSpec,
  ExcursionQuality,
  ParseAnswers,
  ParsedTrade,
  ParseQuestion,
  ParseResult,
  ParseWarning,
  ProfitBasis,
  SkippedRow,
  ValueUnit,
} from "./types";

const REQUIRED = [
  "Instrument",
  "Account",
  "Market pos.",
  "Qty",
  "Entry price",
  "Exit price",
  "Entry time",
  "Exit time",
  "Profit",
] as const;
const OTHER_FEES = ["Clearing Fee", "Exchange Fee", "IP Fee", "NFA Fee"];

/** Share of checkable rows that must agree before we trust a detection. */
const AGREEMENT = 0.9;

interface Row {
  line: number;
  trade: ParsedTrade;
  profit: ParsedNumber;
  mae: ParsedNumber | null;
  mfe: ParsedNumber | null;
  commissionCents: Cents;
  otherFeesCents: Cents;
  spec: ContractSpec | null;
  /** Points gained per contract, from the prices. */
  points: number | null;
}

const normalize = (header: string) => header.trim().replace(/\s+/g, " ").toLowerCase();

/**
 * Parses a NinjaTrader 8 Trade Performance export (Trades grid).
 *
 * Anything the file does not settle comes back in `questions`. Call again with
 * the user's `answers` to finish. Nothing leaves the browser.
 */
export function parseNinjaTraderCsv(text: string, answers: ParseAnswers = {}): ParseResult {
  const source = text.replace(/^\uFEFF/, "");
  if (!source.trim()) return { ok: false, error: "This file is empty." };

  const { data } = Papa.parse<string[]>(source, { delimiter: ",", skipEmptyLines: false });
  const headerIndex = data.findIndex((cells) => cells.some((cell) => cell.trim()));
  const headers = data[headerIndex].map(normalize);
  const column = (name: string) => headers.indexOf(normalize(name));

  const absent = REQUIRED.filter((name) => column(name) === -1);
  if (absent.length > 0) {
    return {
      ok: false,
      error:
        `This doesn't look like a NinjaTrader 8 Trades export. Missing columns: ${absent.join(", ")}. ` +
        "In Trade Performance, choose the Trades display, then right-click the grid and export it.",
    };
  }

  const body = data
    .map((cells, index) => ({ cells, line: index + 1 }))
    .slice(headerIndex + 1)
    .filter(({ cells }) => cells.some((cell) => cell.trim()));
  if (body.length === 0) return { ok: false, error: "This export has no trades in it." };

  const warnings: ParseWarning[] = [];
  const detectedOrder = detectDateOrder(
    body.flatMap(({ cells }) => [cells[column("Entry time")] ?? "", cells[column("Exit time")] ?? ""]),
  );
  const dateOrder = answers.dateOrder ?? detectedOrder ?? "MDY";
  if (!answers.dateOrder && !detectedOrder) {
    warnings.push({
      code: "dateOrderAssumed",
      message: "Dates were read as month/day/year. Check the preview, and switch if that is wrong.",
    });
  }

  const contracts = { ...CONTRACTS, ...answers.contracts };
  const { rows, skipped } = readRows(body, headers.length, column, dateOrder, contracts);
  const questions: ParseQuestion[] = [];

  // Units. A currency symbol settles it; a bare number never does.
  const profitUnit = detectUnit(rows.map((row) => row.profit)) ?? answers.profitUnit ?? null;
  const excursionCells = rows.flatMap((row) => [row.mae, row.mfe]).filter((cell) => cell !== null);
  const excursionUnit =
    excursionCells.length === 0
      ? null
      : (detectUnit(excursionCells) ?? answers.excursionUnit ?? null);
  if (rows.length > 0 && !profitUnit) questions.push({ kind: "profitUnit" });
  if (excursionCells.length > 0 && !excursionUnit) questions.push({ kind: "excursionUnit" });

  const converts = [profitUnit, excursionUnit].some((unit) => unit === "points" || unit === "ticks");
  if (converts) {
    const unknown = [...new Set(rows.filter((row) => !row.spec).map((r) => rootSymbol(r.trade.instrument)))];
    if (unknown.length > 0) questions.push({ kind: "pointValue", instruments: unknown });
    warnings.push({
      code: "unverifiedUnitConversion",
      message:
        "This export uses points or ticks. Amounts were converted using each contract's point value, " +
        "so check a few against NinjaTrader. An export shown in currency is more reliable.",
    });
  }

  // Fees.
  const profitBasis = resolveBasis(rows, profitUnit, answers.profitBasis);
  if (rows.length > 0 && profitUnit && !profitBasis) questions.push({ kind: "profitBasis" });

  applyProfit(rows, profitUnit, profitBasis);
  applyExcursions(rows, excursionUnit);
  warnings.push(...profitWarnings(rows, profitUnit, profitBasis));

  const accounts = summarizeAccounts(rows, warnings);

  return {
    ok: true,
    trades: rows.map((row) => row.trade),
    skipped,
    accounts,
    questions,
    warnings,
    detected: { profitUnit, excursionUnit, profitBasis, dateOrder },
  };
}

function readRows(
  body: { cells: string[]; line: number }[],
  headerCount: number,
  column: (name: string) => number,
  dateOrder: "MDY" | "DMY",
  contracts: Record<string, ContractSpec>,
): { rows: Row[]; skipped: SkippedRow[] } {
  const rows: Row[] = [];
  const skipped: SkippedRow[] = [];
  const seen = new Set<string>();

  for (const { cells, line } of body) {
    const raw = cells.join(",");
    const skip = (reason: string) => skipped.push({ line, reason, raw });
    const cell = (name: string) => (column(name) === -1 ? "" : (cells[column(name)] ?? "").trim());

    if (cells.length !== headerCount) {
      skip(`Expected ${headerCount} columns but found ${cells.length}.`);
      continue;
    }
    const tradeNumber = cell("Trade number");
    if (tradeNumber && seen.has(raw)) {
      skip("Exact duplicate of an earlier row.");
      continue;
    }
    seen.add(raw);

    const instrument = cell("Instrument");
    const account = cell("Account");
    if (!instrument || !account) {
      skip(instrument ? "Account is blank." : "Instrument is blank.");
      continue;
    }
    const position = cell("Market pos.").toLowerCase();
    if (position !== "long" && position !== "short") {
      skip(`Direction "${cell("Market pos.")}" is not Long or Short.`);
      continue;
    }
    const quantity = parseNumber(cell("Qty"))?.value ?? 0;
    if (!Number.isInteger(quantity) || quantity <= 0) {
      skip(`Quantity "${cell("Qty")}" is not a whole number of contracts.`);
      continue;
    }
    const entryTime = parseWallTime(cell("Entry time"), dateOrder);
    const exitTime = parseWallTime(cell("Exit time"), dateOrder);
    if (!entryTime || !exitTime) {
      const name = entryTime ? "Exit time" : "Entry time";
      skip(`${name} "${cell(name)}" could not be read.`);
      continue;
    }
    if (wallToUtcMs(exitTime) < wallToUtcMs(entryTime)) {
      skip("Exit time is before entry time.");
      continue;
    }

    const badNumber = ["Profit", "Commission", ...OTHER_FEES, "MAE", "MFE"].find(
      (name) => (cell(name) !== "" || name === "Profit") && !parseNumber(cell(name)),
    );
    if (badNumber) {
      skip(`${badNumber} "${cell(badNumber)}" could not be read as a number.`);
      continue;
    }

    const fee = (name: string) => toCents(Math.abs(parseNumber(cell(name))?.value ?? 0));
    const commissionCents = fee("Commission");
    const otherFeesCents = OTHER_FEES.reduce((sum, name) => sum + fee(name), 0);
    const entryPrice = parseNumber(cell("Entry price"))?.value ?? null;
    const exitPrice = parseNumber(cell("Exit price"))?.value ?? null;

    rows.push({
      line,
      profit: parseNumber(cell("Profit"))!,
      mae: parseNumber(cell("MAE")),
      mfe: parseNumber(cell("MFE")),
      commissionCents,
      otherFeesCents,
      spec: contracts[rootSymbol(instrument)] ?? null,
      points:
        entryPrice === null || exitPrice === null
          ? null
          : (exitPrice - entryPrice) * (position === "long" ? 1 : -1),
      trade: {
        line,
        tradeNumber,
        instrument,
        account,
        strategy: cell("Strategy"),
        direction: position,
        quantity,
        entryPrice,
        exitPrice,
        entryTime,
        exitTime,
        feesCents: commissionCents + otherFeesCents,
        grossProfitCents: null,
        netProfitCents: null,
        maeCents: null,
        mfeCents: null,
      },
    });
  }
  return { rows, skipped };
}

function detectUnit(cells: ParsedNumber[]): ValueUnit | null {
  return cells.length > 0 && cells.every((cell) => cell.symbol !== null) ? "currency" : null;
}

/** Gross P&L from prices alone, independent of the Profit column. */
function priceGrossCents(row: Row): Cents | null {
  if (row.points === null || !row.spec) return null;
  return toCents(row.points * row.trade.quantity * row.spec.pointValue);
}

function feesInProfit(row: Row, basis: ProfitBasis): Cents {
  if (basis === "gross") return 0;
  return row.commissionCents + (basis === "netOfAllFees" ? row.otherFeesCents : 0);
}

/**
 * Works out what the Profit column has already deducted by comparing it with
 * the prices. Falls back to the user's answer, and to null when neither helps.
 */
function resolveBasis(
  rows: Row[],
  unit: ValueUnit | null,
  answer: ProfitBasis | undefined,
): ProfitBasis | null {
  // Points and ticks are rebuilt from prices, so the column's basis is moot.
  if (unit === "points" || unit === "ticks") return "gross";
  // With no fees at all, every basis gives the same result.
  if (rows.every((row) => row.trade.feesCents === 0)) return "gross";
  if (unit !== "currency") return null;

  // Each basis is only judged on rows where it differs from the others.
  const checkable = rows.filter((row) => row.trade.feesCents > 0 && priceGrossCents(row) !== null);
  if (checkable.length > 0) {
    const hasOtherFees = checkable.some((row) => row.otherFeesCents > 0);
    const options: ProfitBasis[] = hasOtherFees
      ? ["netOfAllFees", "netOfCommission", "gross"]
      : ["netOfAllFees", "gross"];
    const fits = options.filter((basis) => {
      const matches = checkable.filter((row) => profitMatches(row, basis)).length;
      return matches / checkable.length >= AGREEMENT;
    });
    if (fits.length === 1) return fits[0];
  }
  return answer ?? null;
}

function profitMatches(row: Row, basis: ProfitBasis): boolean {
  const gross = priceGrossCents(row);
  if (gross === null) return true;
  // A cent of slack covers NinjaTrader's own rounding.
  return Math.abs(gross - feesInProfit(row, basis) - toCents(row.profit.value)) <= 1;
}

function applyProfit(rows: Row[], unit: ValueUnit | null, basis: ProfitBasis | null): void {
  if (!unit || !basis) return;
  for (const row of rows) {
    const gross =
      unit === "currency"
        ? toCents(row.profit.value) + feesInProfit(row, basis)
        : priceGrossCents(row);
    row.trade.grossProfitCents = gross;
    row.trade.netProfitCents = gross === null ? null : gross - row.trade.feesCents;
  }
}

function applyExcursions(rows: Row[], unit: ValueUnit | null): void {
  if (!unit) return;
  const dollars = (row: Row, value: number): number | null => {
    if (unit === "currency") return value;
    if (!row.spec) return null;
    // Points and ticks are per contract.
    const perUnit = unit === "points" ? row.spec.pointValue : row.spec.pointValue * row.spec.tickSize;
    return value * perUnit * row.trade.quantity;
  };
  for (const row of rows) {
    const mae = row.mae && dollars(row, Math.abs(row.mae.value));
    const mfe = row.mfe && dollars(row, Math.abs(row.mfe.value));
    row.trade.maeCents = mae === null ? null : toCents(mae);
    row.trade.mfeCents = mfe === null ? null : toCents(mfe);
  }
}

function profitWarnings(
  rows: Row[],
  unit: ValueUnit | null,
  basis: ProfitBasis | null,
): ParseWarning[] {
  const warnings: ParseWarning[] = [];

  const symbols = new Set(rows.map((row) => row.profit.symbol).filter((s) => s !== null && s !== "$"));
  if (symbols.size > 0) {
    warnings.push({
      code: "nonUsdCurrency",
      message: "This export is not in US dollars. Results compare its amounts to US dollar limits as is.",
    });
  }

  const free = rows.filter((row) => row.trade.feesCents === 0);
  if (free.length > 0) {
    warnings.push({
      code: "zeroFees",
      message: `${free.length} of ${rows.length} trades show no commission, so results may look better than a real account would.`,
      lines: free.map((row) => row.line),
    });
  }

  if (unit === "currency" && basis) {
    const wrong = rows.filter((row) => !profitMatches(row, basis));
    if (wrong.length > 0) {
      warnings.push({
        code: "priceProfitMismatch",
        message: `${wrong.length} trades have a profit that doesn't match their prices. The Profit column was used.`,
        lines: wrong.map((row) => row.line),
      });
    }
  }
  return warnings;
}

/**
 * Judges MAE/MFE one account at a time. NinjaTrader can export placeholders in
 * which both columns repeat the size of the closing P&L, so a losing trade
 * claims an equal open profit. Trusting those would invent price moves, so
 * they are removed and treated as missing.
 */
function summarizeAccounts(rows: Row[], warnings: ParseWarning[]): AccountSummary[] {
  const byAccount = new Map<string, Row[]>();
  for (const row of rows) {
    const group = byAccount.get(row.trade.account);
    if (group) group.push(row);
    else byAccount.set(row.trade.account, [row]);
  }

  return [...byAccount].map(([account, group]) => {
    let excursions: ExcursionQuality;
    const present = group.filter((r) => r.mae !== null && r.mfe !== null);
    const moved = present.filter((r) => r.trade.grossProfitCents);
    const mirrored = moved.filter((r) => {
      const size = Math.abs(r.trade.grossProfitCents!);
      return r.trade.maeCents === size && r.trade.mfeCents === size;
    });

    if (present.length === 0) {
      excursions = "missing";
      warnings.push({
        code: "excursionsMissing",
        account,
        message: `${account} has no MAE or MFE, so intraday drawdown can't be verified.`,
      });
    } else if (moved.length > 0 && mirrored.length / moved.length >= AGREEMENT) {
      excursions = "placeholder";
      for (const row of group) row.trade.maeCents = row.trade.mfeCents = null;
      warnings.push({
        code: "excursionsPlaceholder",
        account,
        message:
          `${account} has placeholder MAE and MFE: both just repeat the size of each trade's final profit or loss. ` +
          "They were ignored, so intraday drawdown can't be verified.",
      });
    } else {
      excursions = present.length < group.length ? "partial" : "ok";
      if (excursions === "partial") {
        warnings.push({
          code: "excursionsMissing",
          account,
          message: `${group.length - present.length} trades in ${account} have no MAE or MFE, so intraday drawdown can't be fully verified.`,
          lines: group.filter((r) => !present.includes(r)).map((r) => r.line),
        });
      }
      // A trade can't close beyond its own best or worst point.
      const impossible = present.filter((r) => {
        const { grossProfitCents: gross, maeCents, mfeCents } = r.trade;
        if (gross === null || maeCents === null || mfeCents === null) return false;
        return maeCents < -gross - 1 || mfeCents < gross - 1;
      });
      if (impossible.length > 0) {
        warnings.push({
          code: "excursionsInconsistent",
          account,
          message: `${impossible.length} trades in ${account} closed beyond their own MAE or MFE. Check the units you chose.`,
          lines: impossible.map((r) => r.line),
        });
      }
    }
    return { account, tradeCount: group.length, excursions };
  });
}
