import type { UploadedFile } from "./analyze";
import type { ParseAnswers } from "./types";

/** Everything the user entered. Saved with a report so it can be reopened. */
export interface AnalyzerState {
  files: UploadedFile[];
  isSample: boolean;
  answers: ParseAnswers;
  account: string | null;
  timeZone: string | null;
  copied: boolean | null;
  copiedFrom: string | null;
  rejectedMissing: ReadonlySet<string>;
  endingBalance: string;
}

export const EMPTY_STATE: AnalyzerState = {
  files: [],
  isSample: false,
  answers: {},
  account: null,
  timeZone: null,
  copied: null,
  copiedFrom: null,
  rejectedMissing: new Set(),
  endingBalance: "",
};
