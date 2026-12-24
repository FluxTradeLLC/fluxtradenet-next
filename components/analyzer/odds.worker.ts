import type { Position } from "@/lib/analyzer/positions";
import type { AccountRules } from "@/lib/analyzer/rules";
import { buildOddsReport } from "@/lib/analyzer/what-if";

export interface OddsRequest {
  positions: Position[];
  rules: AccountRules;
}

self.onmessage = ({ data }: MessageEvent<OddsRequest>) => {
  self.postMessage(buildOddsReport(data.positions, data.rules));
};
