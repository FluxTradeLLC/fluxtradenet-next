export interface ParsedNumber {
  value: number;
  /** "$", "€", "£", or null when the cell is a bare number. */
  symbol: string | null;
}

const NUMBER = /^([$€£])?(\d{1,3}(?:,\d{3})+|\d+)?(\.\d+)?$/;

/**
 * Parses "$1,234.50", "($51.90)", "-$51.90" and "$-51.90". Returns null for
 * anything else, including decimal commas, rather than guessing.
 */
export function parseNumber(input: string): ParsedNumber | null {
  let text = input.trim();
  let negative = false;

  if (text.startsWith("(") && text.endsWith(")")) {
    negative = true;
    text = text.slice(1, -1).trim();
  }

  const minus = /^([$€£]?)\s*[-\u2212]\s*/.exec(text);
  if (minus) {
    if (negative) return null;
    negative = true;
    text = minus[1] + text.slice(minus[0].length);
    if (minus[1] === "" && /^[$€£]\s/.test(text)) {
      text = text[0] + text.slice(1).trim();
    }
  }

  const match = NUMBER.exec(text);
  if (!match || (match[2] === undefined && match[3] === undefined)) return null;

  const magnitude = Number(`${(match[2] ?? "0").replace(/,/g, "")}${match[3] ?? ""}`);
  if (!Number.isFinite(magnitude)) return null;
  return {
    value: negative && magnitude !== 0 ? -magnitude : magnitude,
    symbol: match[1] ?? null,
  };
}

/** Rounds half away from zero, without binary artifacts such as 1.005 * 100. */
export function toCents(dollars: number): number {
  const cents = Math.round(Number((Math.abs(dollars) * 100).toFixed(4)));
  return dollars < 0 && cents !== 0 ? -cents : cents;
}
