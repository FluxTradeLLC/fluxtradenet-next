import type { LoadedFiles, ParsedTrade, WallTime } from "@/lib/analyzer";
import { formatMoney, plural } from "@/lib/analyzer/format";
import { Notice } from "./ui";

const PREVIEW_ROWS = 8;

function wall({ month, day, hour, minute, second }: WallTime): string {
  const two = (value: number) => String(value).padStart(2, "0");
  return `${month}/${day} ${((hour + 11) % 12) + 1}:${two(minute)}:${two(second)} ${hour < 12 ? "AM" : "PM"}`;
}
const money = (cents: number | null) => (cents === null ? "–" : formatMoney(cents));

type Props = { loaded: LoadedFiles; account: string; approximateCount: number };

/** Shows what was read, every skipped row, and anything worth a second look. */
export function TradePreview({ loaded, account, approximateCount }: Props) {
  const trades: ParsedTrade[] = loaded.trades.filter((trade) => trade.account === account);
  const lines = new Set(trades.map((trade) => trade.line));
  // One warning can repeat in every daily file, so show each message once.
  const warnings = [
    ...new Set(
      loaded.warnings
        .filter((w) => (w.account ? w.account === account : !w.lines || w.lines.some((line) => lines.has(line))))
        .filter((w) => w.code !== "dateOrderAssumed" && w.code !== "zeroFees")
        .map((w) => w.message),
    ),
  ];
  const free = trades.filter((trade) => trade.feesCents === 0).length;
  if (free > 0) {
    warnings.push(
      `${free} of ${trades.length} trades show no commission, so results may look better than a real account would.`,
    );
  }
  if (approximateCount > 0) {
    warnings.push(
      `${plural(approximateCount, "position")} combined trades that were open together but started or ended at different times. Results for them are approximate.`,
    );
  }

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted">
        Read {plural(trades.length, "trade")} for {account}.
        {loaded.duplicates > 0
          ? ` ${plural(loaded.duplicates, "trade")} appeared in more than one file and counted once.`
          : ""}
      </p>
      <div className="overflow-x-auto rounded-xl border border-border" tabIndex={0} role="region" aria-label="First trades read">
        <table className="w-full min-w-[640px] text-left text-sm">
          <thead className="bg-surface-elevated text-muted">
            <tr>
              {["Contract", "Side", "Qty", "Entry", "Exit", "Net profit", "MAE", "MFE"].map((name) => (
                <th key={name} scope="col" className="px-3 py-2 font-medium">
                  {name}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="tabular-nums text-white">
            {trades.slice(0, PREVIEW_ROWS).map((trade, index) => (
              <tr key={index} className="border-t border-border">
                <td className="px-3 py-2 whitespace-nowrap">{trade.instrument}</td>
                <td className="px-3 py-2">{trade.direction === "long" ? "Long" : "Short"}</td>
                <td className="px-3 py-2">{trade.quantity}</td>
                <td className="px-3 py-2 whitespace-nowrap">{wall(trade.entryTime)}</td>
                <td className="px-3 py-2 whitespace-nowrap">{wall(trade.exitTime)}</td>
                <td className="px-3 py-2">{money(trade.netProfitCents)}</td>
                <td className="px-3 py-2">{money(trade.maeCents)}</td>
                <td className="px-3 py-2">{money(trade.mfeCents)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {trades.length > PREVIEW_ROWS ? (
        <p className="text-sm text-muted">Showing the first {PREVIEW_ROWS}.</p>
      ) : null}
      {warnings.map((message) => (
        <Notice key={message} tone="warning">
          {message}
        </Notice>
      ))}
      {loaded.skipped.length > 0 ? (
        <details className="rounded-xl border border-amber-400/40 px-4 py-3 text-sm" open={loaded.skipped.length <= 5}>
          <summary className="cursor-pointer text-amber-100">
            {plural(loaded.skipped.length, "row")} skipped
          </summary>
          <ul className="mt-3 space-y-1 text-muted">
            {loaded.skipped.map((row) => (
              <li key={`${row.file}-${row.line}`}>
                {row.file}, line {row.line}: {row.reason}
              </li>
            ))}
          </ul>
        </details>
      ) : null}
    </div>
  );
}
