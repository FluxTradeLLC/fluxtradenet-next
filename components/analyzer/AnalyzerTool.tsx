"use client";

import { useEffect, useMemo } from "react";
import {
  loadFiles,
  suggestCopySources,
  type AccountRules,
  type Analysis,
} from "@/lib/analyzer";
import { formatWholeMoney } from "@/lib/analyzer/format";
import { buildReport, readEndingBalance } from "@/lib/analyzer/build-report";
import { CopierPanel } from "./CopierPanel";
import { EmailReport } from "./EmailReport";
import { FileQuestions } from "./FileQuestions";
import { FullReport } from "./FullReport";
import { FullReportOffer } from "./FullReportOffer";
import { OnlineNotice } from "./OnlineNotice";
import { PaymentNotice } from "./PaymentNotice";
import { ResultPanel } from "./ResultPanel";
import { SavedReports } from "./SavedReports";
import { EMPTY_STATE, type AnalyzerState } from "@/lib/analyzer/state";
import { TradePreview } from "./TradePreview";
import { cardClass, Field, inputClass, Notice } from "./ui";
import { UploadPanel } from "./UploadPanel";
import { useReport } from "./useReport";

const COMMON_ZONES: [string, string][] = [
  ["America/New_York", "Eastern (New York)"],
  ["America/Chicago", "Central (Chicago)"],
  ["America/Denver", "Mountain (Denver)"],
  ["America/Los_Angeles", "Pacific (Los Angeles)"],
];

const TYPES: Record<AccountRules["drawdown"]["type"], string> = {
  static: "fixed drawdown",
  endOfDayTrailing: "drawdown trailing each day's close",
  intradayTrailing: "drawdown trailing your highest open profit",
};

export function AnalyzerTool({ rules }: { rules: AccountRules[] }) {
  const report = useReport(rules.map((candidate) => candidate.id));
  const { state, setState, rulesId, setRulesId, payment, paid } = report;
  const update = (change: Partial<AnalyzerState>) => setState((current) => ({ ...current, ...change }));

  const { files, answers, copied, copiedFrom, rejectedMissing, endingBalance } = state;
  const selectedRules = rules.find((candidate) => candidate.id === rulesId) ?? rules[0];
  const firmRules = rules.filter((candidate) => candidate.firm === selectedRules.firm);
  const loaded = useMemo(() => loadFiles(files, answers), [files, answers]);
  // Only read once there are files, so the server and browser render the same page.
  const deviceZone = files.length > 0 ? Intl.DateTimeFormat().resolvedOptions().timeZone : "America/New_York";
  const timeZone = state.timeZone ?? deviceZone;
  const zones = COMMON_ZONES.some(([zone]) => zone === timeZone)
    ? COMMON_ZONES
    : ([[timeZone, timeZone.replaceAll("_", " ")], ...COMMON_ZONES] as [string, string][]);

  const account =
    loaded.accounts.find((candidate) => candidate.account === state.account)?.account ??
    (loaded.accounts.length === 1 ? loaded.accounts[0].account : null);
  const { savePaid, uploadPaid } = report;
  // Keeps a paid report up to date as its settings change. If storage fails, the
  // report still works, and the payment link still opens it with a new upload.
  useEffect(() => {
    if (account) savePaid(account, timeZone).catch(() => {});
  }, [account, timeZone, savePaid]);
  // Waits for a pause in the changes, rather than sending each one.
  useEffect(() => {
    if (!account) return;
    const timer = setTimeout(() => void uploadPaid(account, timeZone), 1000);
    return () => clearTimeout(timer);
  }, [account, timeZone, uploadPaid]);
  const otherAccounts = loaded.accounts.map((candidate) => candidate.account).filter((name) => name !== account);
  const ready = account !== null && loaded.questions.length === 0;

  const suggestions = useMemo(
    () =>
      copied && ready && account
        ? suggestCopySources(loaded.trades, { account, timeZone, rules: selectedRules })
        : [],
    [copied, ready, account, loaded, timeZone, selectedRules],
  );

  const { valid: endingBalanceValid } = readEndingBalance(endingBalance);

  const { analysis, comparison, error } = useMemo((): {
    analysis: Analysis | null;
    comparison: { rules: AccountRules; analysis: Analysis }[];
    error: string | null;
  } => {
    if (!ready || !account) return { analysis: null, comparison: [], error: null };
    try {
      const options = { account, timeZone, rules: selectedRules, compareWith: paid ? rules : [] };
      return { ...buildReport(loaded.trades, state, options), error: null };
    } catch {
      return {
        analysis: null,
        comparison: [],
        error: "These trades couldn't be checked, because some have no usable price or profit. Try an export shown in currency.",
      };
    }
  }, [ready, account, loaded, timeZone, selectedRules, state, paid, rules]);

  const quality = loaded.accounts.find((candidate) => candidate.account === account)?.excursions;

  return (
    <div className="space-y-6 text-left">
      <div className="print:hidden">
        <PaymentNotice payment={payment} hasTrades={files.length > 0} onRetry={report.retry} />
      </div>
      <div className="print:hidden">
        <UploadPanel
          files={files}
          onAdd={(added) => {
            const names = new Set(added.map((file) => file.name));
            const kept = state.isSample ? [] : files.filter((file) => !names.has(file.name));
            const next = { ...(state.isSample ? EMPTY_STATE : state), files: [...kept, ...added] };
            // A payment covers the trades it was made for. With none here, these are them.
            if (kept.length === 0 && paid && files.length === 0) setState(next);
            else report.reset(next);
          }}
          isSample={state.isSample}
          onSample={(file) => {
            report.reset({
              ...EMPTY_STATE,
              files: [file],
              isSample: true,
              timeZone: "America/New_York",
              copied: false,
            });
          }}
          onClear={() => report.reset(EMPTY_STATE)}
        />
      </div>
      <SavedReports openId={report.reportId} />

      {loaded.errors.map(({ file, message }) => (
        <div key={file} role="alert">
          <Notice tone="warning">
            {file}: {message}
          </Notice>
        </div>
      ))}

      {loaded.accounts.length > 0 ? (
        <>
          <section className={`${cardClass} print:hidden`} aria-labelledby="setup-heading">
            <h2 id="setup-heading" className="text-xl font-bold text-white">
              Check the details
            </h2>
            <div className="mt-5 grid gap-5 sm:grid-cols-2">
              {loaded.accounts.length > 1 ? (
                <Field id="account" label="Which account do you want to check?">
                  <select
                    id="account"
                    className={inputClass}
                    value={account ?? ""}
                    onChange={(event) => {
                      const next = {
                        ...state,
                        account: event.target.value,
                        copied: null,
                        copiedFrom: null,
                        rejectedMissing: new Set<string>(),
                        endingBalance: "",
                      };
                      // Another account is another report.
                      if (account === null) setState(next);
                      else report.reset(next);
                    }}
                  >
                    <option value="" disabled>
                      Choose an account
                    </option>
                    {loaded.accounts.map(({ account: name, tradeCount }) => (
                      <option key={name} value={name}>
                        {name} ({tradeCount} rows)
                      </option>
                    ))}
                  </select>
                </Field>
              ) : null}
              <Field id="firm" label="Prop firm">
                <select
                  id="firm"
                  className={inputClass}
                  value={selectedRules.firm}
                  onChange={(event) => {
                    const accounts = rules.filter((candidate) => candidate.firm === event.target.value);
                    const sameSize = accounts.find(
                      (candidate) => candidate.startingBalance === selectedRules.startingBalance,
                    );
                    setRulesId((sameSize ?? accounts[0]).id);
                  }}
                >
                  {[...new Set(rules.map((candidate) => candidate.firm))].map((firm) => (
                    <option key={firm} value={firm}>
                      {firm}
                    </option>
                  ))}
                </select>
              </Field>
              <Field
                id="rules"
                label="Account type"
                hint={`${formatWholeMoney(selectedRules.profitTarget)} target, ${formatWholeMoney(selectedRules.drawdown.amount)} ${TYPES[selectedRules.drawdown.type]}${selectedRules.status === "draft" ? ". Unverified draft, only shown in development." : ""}`}
              >
                <select
                  id="rules"
                  aria-describedby="rules-hint"
                  className={inputClass}
                  value={selectedRules.id}
                  onChange={(event) => setRulesId(event.target.value)}
                >
                  {[...new Set(firmRules.map((candidate) => candidate.startingBalance))].map((size) => (
                    <optgroup key={size} label={`${formatWholeMoney(size)} account`}>
                      {firmRules.filter((candidate) => candidate.startingBalance === size).map((candidate) => (
                        <option key={candidate.id} value={candidate.id}>
                          {candidate.accountName}
                        </option>
                      ))}
                    </optgroup>
                  ))}
                </select>
              </Field>
              <Field
                id="time-zone"
                label="Time zone of the export"
                hint="Usually your computer's. Change it if NinjaTrader is set to another."
              >
                <select
                  id="time-zone"
                  aria-describedby="time-zone-hint"
                  className={inputClass}
                  value={timeZone}
                  onChange={(event) => update({ timeZone: event.target.value })}
                >
                  {zones.map(([zone, label]) => (
                    <option key={zone} value={zone}>
                      {label}
                    </option>
                  ))}
                </select>
              </Field>
              {loaded.dateOrderAssumed || answers.dateOrder ? (
                <Field id="date-order" label="Date format" hint="Your dates could be read either way. Check the preview.">
                  <select
                    id="date-order"
                    aria-describedby="date-order-hint"
                    className={inputClass}
                    value={answers.dateOrder ?? "MDY"}
                    onChange={(event) =>
                      update({ answers: { ...answers, dateOrder: event.target.value as "MDY" | "DMY" } })
                    }
                  >
                    <option value="MDY">Month/day/year</option>
                    <option value="DMY">Day/month/year</option>
                  </select>
                </Field>
              ) : null}
            </div>
            {loaded.questions.length > 0 ? (
              <div className="mt-6">
                <FileQuestions
                  questions={loaded.questions}
                  answers={answers}
                  onChange={(next) => update({ answers: next })}
                />
              </div>
            ) : null}
            {ready ? (
              <div className="mt-6 border-t border-border pt-6">
                {(quality === "placeholder" || quality === "missing") && copied === null ? (
                  <div className="mb-5">
                    <Notice tone="warning">
                      This account&apos;s export has no real highs and lows for its trades. That is common when a trade
                      copier placed them.
                    </Notice>
                  </div>
                ) : null}
                <CopierPanel
                  copied={copied}
                  onCopied={(value) => update({ copied: value })}
                  suggestions={suggestions}
                  otherAccounts={otherAccounts}
                  copiedFrom={copiedFrom}
                  onCopiedFrom={(name) => update({ copiedFrom: name, rejectedMissing: new Set() })}
                  endingBalance={endingBalance}
                  onEndingBalance={(value) => update({ endingBalance: value })}
                  endingBalanceValid={endingBalanceValid}
                  analysis={analysis}
                  timeZone={timeZone}
                  rejectedMissing={rejectedMissing}
                  onToggleMissing={(key) => {
                    const next = new Set(rejectedMissing);
                    if (!next.delete(key)) next.add(key);
                    update({ rejectedMissing: next });
                  }}
                />
              </div>
            ) : null}
          </section>

          {account ? (
            <details className={`${cardClass} print:hidden`}>
              <summary className="cursor-pointer text-lg font-semibold text-white">Trades we read</summary>
              <div className="mt-5">
                <TradePreview
                  loaded={loaded}
                  account={account}
                  approximateCount={analysis?.positions.filter((p) => p.approximate).length ?? 0}
                />
              </div>
            </details>
          ) : null}
        </>
      ) : null}

      {error ? (
        <div role="alert">
          <Notice tone="warning">{error}</Notice>
        </div>
      ) : null}
      {analysis && account ? (
        <div id="full-report" className="scroll-mt-24 space-y-6" data-report>
          {paid ? (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm text-muted">
                Full report for {account}, made on {new Date().toLocaleDateString("en-US")}
              </p>
              <div className="print:hidden">
                <button type="button" className="btn-primary px-5 py-2.5 text-sm" onClick={() => window.print()}>
                  Save as PDF
                </button>
              </div>
            </div>
          ) : null}
          {paid ? <OnlineNotice status={report.online} onRetry={() => void uploadPaid(account, timeZone)} /> : null}
          {report.online === "saved" || report.online === "saving" ? (
            <EmailReport
              key={report.reportId}
              ready={report.online === "saved"}
              onSend={(email) => report.sendTo(account, email)}
            />
          ) : null}
          <ResultPanel analysis={analysis} rules={selectedRules} full={paid} />
          {paid ? (
            <FullReport analysis={analysis} rules={selectedRules} timeZone={timeZone} comparison={comparison} />
          ) : (
            <FullReportOffer
              isSample={state.isSample}
              busy={payment === "redirecting" || payment === "checking"}
              error={report.buyError}
              onBuy={() => report.buy(account, timeZone)}
            />
          )}
        </div>
      ) : null}
    </div>
  );
}
