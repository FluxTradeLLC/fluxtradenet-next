"use client";

import { missingKey, type Analysis, type CopySourceMatch } from "@/lib/analyzer";
import { formatClock, formatDay, formatMoney, plural } from "@/lib/analyzer/format";
import { Field, inputClass, Notice } from "./ui";

type Props = {
  copied: boolean | null;
  onCopied: (copied: boolean) => void;
  suggestions: CopySourceMatch[];
  otherAccounts: string[];
  copiedFrom: string | null;
  onCopiedFrom: (account: string) => void;
  endingBalance: string;
  onEndingBalance: (value: string) => void;
  endingBalanceValid: boolean;
  analysis: Analysis | null;
  timeZone: string;
  rejectedMissing: ReadonlySet<string>;
  onToggleMissing: (key: string) => void;
};

export function CopierPanel(props: Props) {
  const { copied, onCopied, suggestions, otherAccounts, copiedFrom, analysis, timeZone } = props;
  const matches = new Map(suggestions.map((match) => [match.account, match]));
  const ordered = [
    ...suggestions.map((match) => match.account),
    ...otherAccounts.filter((account) => !matches.has(account)),
  ];

  return (
    <div className="space-y-5">
      <fieldset>
        <legend className="text-sm font-medium text-white">Did a trade copier place these trades?</legend>
        <div className="mt-2 flex gap-3">
          {[
            [true, "Yes"],
            [false, "No"],
          ].map(([value, label]) => (
            <label
              key={String(value)}
              className={`cursor-pointer rounded-xl border px-5 py-2 text-sm has-focus-visible:ring-2 has-focus-visible:ring-flux-green ${
                copied === value ? "border-flux-green bg-flux-green/10 text-white" : "border-border text-muted"
              }`}
            >
              <input
                type="radio"
                name="copied"
                className="sr-only"
                checked={copied === value}
                onChange={() => onCopied(value as boolean)}
              />
              {label as string}
            </label>
          ))}
        </div>
        <p className="mt-2 text-sm text-muted">
          Exports of copied accounts can lack real highs and lows, or miss trades. We can estimate both from the account
          you copied.
        </p>
      </fieldset>

      {copied && ordered.length === 0 ? (
        <Notice tone="warning">
          Your files only contain this account. Add an export that includes the account you were copying.
        </Notice>
      ) : null}

      {copied && ordered.length > 0 ? (
        <Field id="copied-from" label="Which account were you copying?">
          <select
            id="copied-from"
            className={inputClass}
            value={copiedFrom ?? ""}
            onChange={(event) => props.onCopiedFrom(event.target.value)}
          >
            <option value="" disabled>
              Choose an account
            </option>
            {ordered.map((account) => {
              const match = matches.get(account);
              return (
                <option key={account} value={account}>
                  {account} (
                  {match
                    ? `${plural(match.matched, "matching trade")}${match.sameSize > match.matched / 2 ? ", same size" : ""}`
                    : "no matching trades"}
                  )
                </option>
              );
            })}
          </select>
        </Field>
      ) : null}

      {copied && copiedFrom && analysis && analysis.borrowed.length > 0 ? (
        <Notice>
          Highs and lows were estimated from{" "}
          {analysis.borrowed.map(({ account, count }) => `${account} (${plural(count, "trade")})`).join(", ")}.
          {analysis.borrowed.length > 1
            ? ` The others weren't in ${copiedFrom}, so we used accounts that made the same trades.`
            : ""}
        </Notice>
      ) : null}

      {copied && copiedFrom && analysis && analysis.missing.length > 0 ? (
        <fieldset className="rounded-xl border border-amber-400/40 p-4">
          <legend className="px-1 text-sm font-medium text-amber-100">
            {plural(analysis.missing.length, "trade")} may be missing from your export
          </legend>
          <p className="text-sm text-muted">
            {copiedFrom} made {analysis.missing.length === 1 ? "this trade" : "these trades"}, but this account shows
            nothing at that time. Untick any your copier didn&apos;t take.
          </p>
          <ul className="mt-3 space-y-2">
            {analysis.missing.map((position) => {
              const key = missingKey(position);
              const included = !props.rejectedMissing.has(key);
              const shown =
                analysis.positions.find((p) => p.estimatedTrade && missingKey(p) === key) ?? position;
              return (
                <li key={key}>
                  <label className="flex items-start gap-3 text-sm text-white">
                    <input
                      type="checkbox"
                      className="mt-0.5 h-4 w-4 accent-flux-green"
                      checked={included}
                      onChange={() => props.onToggleMissing(key)}
                    />
                    <span>
                      {formatDay(position.tradingDay)} at {formatClock(position.entryMs, timeZone)}:{" "}
                      {plural(position.peakStandard + position.peakMicro, "contract")} of{" "}
                      {position.instruments.join(" and ")}, about {formatMoney(shown.netProfitCents)}
                    </span>
                  </label>
                </li>
              );
            })}
          </ul>
          {analysis.adjustedToBalance ? (
            <p className="mt-3 text-sm text-muted">The amount was adjusted to match your ending balance.</p>
          ) : null}
        </fieldset>
      ) : null}

      <Field
        id="ending-balance"
        label="Actual ending balance (optional)"
        hint={
          props.endingBalanceValid
            ? "We'll use it to check that no trades are missing."
            : "Enter an amount such as 52500.00."
        }
      >
        <input
          id="ending-balance"
          inputMode="decimal"
          placeholder="$52,500.00"
          aria-describedby="ending-balance-hint"
          aria-invalid={!props.endingBalanceValid}
          className={`${inputClass} sm:max-w-xs`}
          value={props.endingBalance}
          onChange={(event) => props.onEndingBalance(event.target.value)}
        />
      </Field>
      {analysis && analysis.unexplainedCents ? (
        <Notice tone="warning">
          Your ending balance is {formatMoney(Math.abs(analysis.unexplainedCents))}{" "}
          {analysis.unexplainedCents > 0 ? "higher" : "lower"} than these trades add up to. The export may be missing
          trades, or cover different dates. The result below may be wrong.
        </Notice>
      ) : null}
    </div>
  );
}
