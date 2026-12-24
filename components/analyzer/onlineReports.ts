import { ApiError, apiFetch } from "@/lib/api";
import { fingerprint, packReport, unpackReport } from "@/lib/analyzer/report-file";
import type { AnalyzerState } from "@/lib/analyzer/state";
import { deleteReport, saveReport } from "./reportStore";

/** A paid report kept by the server, as listed. */
export interface OnlineReport {
  reportId: string;
  account: string;
  rulesId: string;
  createdAt: number;
}

/** Null `access` relies on being signed in. */
const post = <T>(path: string, body: object) =>
  apiFetch<T>(`/analyzer/reports/${path}`, { method: "POST", body: JSON.stringify(body) });

export type SaveResult = "saved" | "deleted" | "different" | "tooBig";

type Paid = { reportId: string; sessionId: string; rulesId: string; account: string; state: AnalyzerState };

/** Sends a paid report's trades to our server. Nothing else in the analyzer does. */
export async function saveOnline({ reportId, sessionId, rulesId, account, state }: Paid): Promise<SaveResult> {
  const data = await packReport(state);
  if (!data) return "tooBig";
  const print = await fingerprint(account, state);
  const { result } = await post<{ result: SaveResult }>("save", {
    reportId,
    sessionId,
    rulesId,
    account,
    fingerprint: print,
    data,
  });
  return result;
}

export const emailLink = (email: string) => post("email", { email });

/** Emails a link to one saved report. The fingerprint proves we have its trades. */
export async function emailReport(report: Omit<Paid, "rulesId">, email: string): Promise<void> {
  const { reportId, sessionId, account, state } = report;
  await post("send", { reportId, sessionId, fingerprint: await fingerprint(account, state), email });
}

export type SharedReportData = { rulesId: string; account: string; state: AnalyzerState };

/** Opens the report from an emailed link, without keeping a copy. */
export async function openShared(
  share: string,
): Promise<{ status: "ready"; report: SharedReportData } | { status: "notFound" | "refunded" }> {
  try {
    const { data, ...fields } = await post<{ rulesId: string; account: string; data: string }>("shared", { share });
    return { status: "ready", report: { ...fields, state: await unpackReport(data) } };
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) return { status: "notFound" };
    if (error instanceof ApiError && error.status === 402) return { status: "refunded" };
    throw error;
  }
}

/** Null when nothing proves who is asking. */
export async function listOnline(access: string | null): Promise<OnlineReport[] | null> {
  try {
    return (await post<{ reports: OnlineReport[] }>("list", { access })).reports;
  } catch (error) {
    if (error instanceof ApiError && error.status === 403) return null;
    throw error;
  }
}

export type OpenResult = "ready" | "refunded" | "notFound" | "storage";

/** Copies a report into this browser, so the analyzer can open it. */
export async function openOnline(reportId: string, access: string | null): Promise<OpenResult> {
  let report: { sessionId: string; rulesId: string; account: string; data: string };
  try {
    report = await post("open", { reportId, access });
  } catch (error) {
    if (error instanceof ApiError && error.status === 402) return "refunded";
    if (error instanceof ApiError && error.status === 404) return "notFound";
    throw error;
  }
  const { data, ...fields } = report;
  const state = await unpackReport(data);
  try {
    await saveReport({ ...fields, id: reportId, savedAt: Date.now(), paid: true, state });
  } catch {
    return "storage";
  }
  return "ready";
}

/** Deletes a report from our server, then this browser's copy of it. */
export async function deleteOnline(reportId: string, access: string | null): Promise<void> {
  await post("delete", { reportId, access });
  await deleteReport(reportId).catch(() => {});
}
