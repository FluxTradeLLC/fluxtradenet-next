/** All money in the analyzer is integer cents. */
export type Cents = number;

export type Direction = "long" | "short";
export type ValueUnit = "currency" | "points" | "ticks";

/**
 * What the export's Profit column already has deducted.
 * - gross: nothing
 * - netOfCommission: the Commission column only
 * - netOfAllFees: Commission plus the clearing/exchange/IP/NFA columns
 */
export type ProfitBasis = "gross" | "netOfCommission" | "netOfAllFees";

export type DateOrder = "MDY" | "DMY";

/** A date and time as printed in the export, before a time zone is applied. */
export interface WallTime {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
}

export interface ParsedTrade {
  /** 1-based line in the uploaded file, so the user can find the row. */
  line: number;
  tradeNumber: string;
  instrument: string;
  account: string;
  strategy: string;
  direction: Direction;
  quantity: number;
  entryPrice: number | null;
  exitPrice: number | null;
  entryTime: WallTime;
  exitTime: WallTime;
  /** Commission plus every other fee column. */
  feesCents: Cents;
  /** Null until the profit unit and basis are known. */
  grossProfitCents: Cents | null;
  netProfitCents: Cents | null;
  /** Positive distances, before fees. Null when missing or not trustworthy. */
  maeCents: Cents | null;
  mfeCents: Cents | null;
}

export interface SkippedRow {
  line: number;
  reason: string;
  raw: string;
}

/** Something the file does not settle, which the user has to answer. */
export type ParseQuestion =
  | { kind: "profitUnit" }
  | { kind: "excursionUnit" }
  | { kind: "profitBasis" }
  | { kind: "pointValue"; instruments: string[] };

export type WarningCode =
  | "dateOrderAssumed"
  | "excursionsMissing"
  | "excursionsPlaceholder"
  | "excursionsInconsistent"
  | "nonUsdCurrency"
  | "priceProfitMismatch"
  | "unverifiedUnitConversion"
  | "zeroFees";

export interface ParseWarning {
  code: WarningCode;
  message: string;
  account?: string;
  lines?: number[];
}

/**
 * - ok: MAE/MFE present and plausible
 * - partial: some rows have no MAE/MFE
 * - missing: no usable MAE/MFE at all
 * - placeholder: both columns just repeat the size of the closing P&L
 */
export type ExcursionQuality = "ok" | "partial" | "missing" | "placeholder";

export interface AccountSummary {
  account: string;
  tradeCount: number;
  excursions: ExcursionQuality;
}

export interface ParseAnswers {
  profitUnit?: ValueUnit;
  excursionUnit?: ValueUnit;
  profitBasis?: ProfitBasis;
  dateOrder?: DateOrder;
  /** Dollars per point and tick size, keyed by root symbol (e.g. "MNQ"). */
  contracts?: Record<string, ContractSpec>;
}

export interface ContractSpec {
  pointValue: number;
  tickSize: number;
}

export interface ParseSuccess {
  ok: true;
  trades: ParsedTrade[];
  skipped: SkippedRow[];
  accounts: AccountSummary[];
  /** Results are not usable until this is empty. */
  questions: ParseQuestion[];
  warnings: ParseWarning[];
  detected: {
    profitUnit: ValueUnit | null;
    excursionUnit: ValueUnit | null;
    profitBasis: ProfitBasis | null;
    dateOrder: DateOrder;
  };
}

export interface ParseFailure {
  ok: false;
  error: string;
}

export type ParseResult = ParseSuccess | ParseFailure;
