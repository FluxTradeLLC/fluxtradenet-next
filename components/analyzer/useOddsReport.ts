"use client";

import { useEffect, useState } from "react";
import type { AccountRules, OddsReport, Position } from "@/lib/analyzer";
import type { OddsRequest } from "./odds.worker";

type Outcome = { positions: Position[]; rules: AccountRules; report: OddsReport | null };

/** Runs the simulations off the main thread, starting over when the trades or rules change. */
export function useOddsReport(positions: Position[], rules: AccountRules) {
  const [outcome, setOutcome] = useState<Outcome | null>(null);

  useEffect(() => {
    const finish = (report: OddsReport | null) => setOutcome({ positions, rules, report });
    const worker = new Worker(new URL("./odds.worker.ts", import.meta.url), { type: "module" });
    worker.onmessage = ({ data }: MessageEvent<OddsReport>) => finish(data);
    worker.onerror = () => finish(null);
    worker.postMessage({ positions, rules } satisfies OddsRequest);
    return () => worker.terminate();
  }, [positions, rules]);

  // A result for earlier trades or rules doesn't count.
  if (outcome?.positions !== positions || outcome.rules !== rules) return { status: "running" as const };
  return outcome.report
    ? { status: "done" as const, report: outcome.report }
    : { status: "error" as const };
}
