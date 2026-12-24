"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { loadFiles, type AccountRules } from "@/lib/analyzer";
import { buildReport } from "@/lib/analyzer/build-report";
import { contentLinkClass } from "@/lib/content-ui";
import { FullReport } from "./FullReport";
import { openShared, type SharedReportData } from "./onlineReports";
import { ResultPanel } from "./ResultPanel";
import { Notice } from "./ui";

type View = { status: "loading" | "failed" | "notFound" | "refunded" } | { status: "ready"; report: SharedReportData };

const MESSAGES: Record<Exclude<View["status"], "ready">, string> = {
  loading: "Opening the report…",
  failed: "The report couldn't be opened just now. Reload the page to try again.",
  notFound: "This link doesn't work. It may have expired, or the report was deleted. Ask whoever sent it for a new one.",
  refunded: "This report was refunded, so it can't be opened.",
};

/** One report, opened from an emailed link. Nothing is kept in this browser. */
export function SharedReport({ rules }: { rules: AccountRules[] }) {
  const [view, setView] = useState<View>({ status: "loading" });

  useEffect(() => {
    let current = 0;
    const load = async () => {
      const request = ++current;
      const token = new URLSearchParams(window.location.hash.slice(1)).get("report");
      const next: View = token
        ? await openShared(token).catch((): View => ({ status: "failed" }))
        : { status: "notFound" };
      if (request === current) setView(next);
    };
    void load();
    // Another emailed link, opened in this tab, only changes the address.
    window.addEventListener("hashchange", load);
    return () => {
      current = -1;
      window.removeEventListener("hashchange", load);
    };
  }, []);

  const shown = useMemo(() => {
    if (view.status !== "ready") return null;
    const { rulesId, account, state } = view.report;
    const selected = rules.find((candidate) => candidate.id === rulesId);
    if (!selected) return null;
    const timeZone = state.timeZone ?? "America/New_York";
    try {
      const { trades } = loadFiles(state.files, state.answers);
      return {
        account,
        timeZone,
        rules: selected,
        ...buildReport(trades, state, { account, timeZone, rules: selected, compareWith: rules }),
      };
    } catch {
      return null;
    }
  }, [view, rules]);

  if (!shown) {
    const status = view.status === "ready" ? "failed" : view.status;
    return (
      <div role="status">
        <Notice tone={status === "loading" ? "info" : "warning"}>{MESSAGES[status]}</Notice>
      </div>
    );
  }
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted">
          Full report for {shown.account}, checked against {shown.rules.firm} {shown.rules.accountName}
        </p>
        <button type="button" className="btn-primary px-5 py-2.5 text-sm print:hidden" onClick={() => window.print()}>
          Save as PDF
        </button>
      </div>
      <ResultPanel analysis={shown.analysis} rules={shown.rules} full />
      <FullReport
        analysis={shown.analysis}
        rules={shown.rules}
        timeZone={shown.timeZone}
        comparison={shown.comparison}
      />
      <p className="text-muted print:hidden">
        <Link href="/analyzer" className={contentLinkClass}>
          Check your own trades for free
        </Link>
      </p>
    </>
  );
}
