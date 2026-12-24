"use client";

import type { AccountRules, Analysis } from "@/lib/analyzer";
import { FullReport } from "./FullReport";
import { ResultPanel } from "./ResultPanel";

type Props = { analysis: Analysis; rules: AccountRules; timeZone: string };

/** The same parts a buyer gets, with trades that come from the server. */
export function SampleReport({ analysis, rules, timeZone }: Props) {
  return (
    <>
      <ResultPanel analysis={analysis} rules={rules} full />
      <FullReport analysis={analysis} rules={rules} timeZone={timeZone} comparison={[]} />
    </>
  );
}
