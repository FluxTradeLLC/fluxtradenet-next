"use client";

import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { startCheckout, verifyPurchase, type PurchaseStatus } from "./payment";
import { emailReport, saveOnline, type SaveResult } from "./onlineReports";
import { getReport, saveReport } from "./reportStore";
import { EMPTY_STATE, type AnalyzerState } from "@/lib/analyzer/state";

export type PaymentStatus = "none" | "redirecting" | "checking" | "canceled" | "unreachable" | PurchaseStatus;

/** Whether a paid report has reached our server. */
export type OnlineStatus = "saving" | "failed" | SaveResult;

export type BuyError = "storage" | "checkout";

const PATH = "/analyzer";

/** The evaluation a link asked for, as in /analyzer?rules=some-firm-50k. */
const linkedRules = () => new URLSearchParams(window.location.search).get("rules");
const neverChanges = () => () => {};

/** Holds what the user entered, and the payment tied to it. */
export function useReport(ruleIds: string[]) {
  const [state, setState] = useState<AnalyzerState>(EMPTY_STATE);
  const [chosenRules, setRulesId] = useState<string | null>(null);
  const linked = useSyncExternalStore(neverChanges, linkedRules, () => null);
  const rulesId = chosenRules ?? (linked && ruleIds.includes(linked) ? linked : ruleIds[0]);
  const [reportId, setReportId] = useState<string | null>(null);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [payment, setPayment] = useState<PaymentStatus>("none");
  const [buyError, setBuyError] = useState<BuyError | null>(null);
  // Tied to its report, so a late answer can't be shown for the next one.
  const [upload, setUpload] = useState<{ reportId: string; status: OnlineStatus } | null>(null);

  const verify = useCallback(async (id: string, session: string, paidBefore: boolean) => {
    setPayment("checking");
    try {
      setPayment(await verifyPurchase(id, session));
    } catch {
      // An outage shouldn't lock a report that Stripe has already confirmed.
      setPayment(paidBefore ? "paid" : "unreachable");
    }
  }, []);

  // Opens the report in the address, after a payment, a refresh or a cancel.
  useEffect(() => {
    const query = new URLSearchParams(window.location.search);
    const id = query.get("report");
    if (!id) return;
    const load = async () => {
      const saved = await getReport(id).catch(() => undefined);
      setReportId(id);
      if (saved) {
        setState(saved.state);
        setRulesId(saved.rulesId);
      }
      if (query.has("canceled")) {
        setPayment("canceled");
        window.history.replaceState(null, "", `${PATH}?report=${id}`);
        return;
      }
      const session = query.get("session_id") ?? saved?.sessionId;
      if (!session) return;
      setSessionId(session);
      await verify(id, session, saved?.paid ?? false);
    };
    void load();
  }, [verify]);

  // The browser's Back button can bring this page back exactly as it was left.
  useEffect(() => {
    const onShow = (event: PageTransitionEvent) => {
      if (event.persisted) setPayment((current) => (current === "redirecting" ? "none" : current));
    };
    window.addEventListener("pageshow", onShow);
    return () => window.removeEventListener("pageshow", onShow);
  }, []);

  const paid = payment === "paid";
  /** Saves a paid report in this browser. Changes whenever there is something new to save. */
  const savePaid = useCallback(
    async (account: string, timeZone: string) => {
      if (!paid || !reportId) return;
      // The time zone is stored, because another device may default to another.
      const saved = { ...state, account, timeZone };
      await saveReport({ id: reportId, savedAt: Date.now(), paid, sessionId, rulesId, account, state: saved });
    },
    [paid, reportId, sessionId, rulesId, state],
  );
  /** The same, on our server. Unpaid reports never get past the first line. */
  const uploadPaid = useCallback(
    async (account: string, timeZone: string) => {
      if (!paid || !reportId || !sessionId || state.isSample) return;
      setUpload({ reportId, status: "saving" });
      const report = { reportId, sessionId, rulesId, account, state: { ...state, account, timeZone } };
      const status = await saveOnline(report).catch(() => "failed" as const);
      setUpload({ reportId, status });
    },
    [paid, reportId, sessionId, rulesId, state],
  );

  const sendTo = async (account: string, email: string) => {
    if (!reportId || !sessionId) throw new Error("Nothing to send");
    await emailReport({ reportId, sessionId, account, state }, email);
  };

  /** Starts a new, unpaid report. A paid one stays saved. */
  const reset = (next: AnalyzerState) => {
    setState(next);
    setReportId(null);
    setSessionId(null);
    setPayment("none");
    setBuyError(null);
    // The address is about to lose the evaluation it asked for.
    setRulesId(rulesId);
    window.history.replaceState(null, "", PATH);
  };

  const buy = async (account: string, timeZone: string) => {
    const id = reportId ?? crypto.randomUUID();
    setBuyError(null);
    setPayment("redirecting");
    try {
      await saveReport({
        id,
        savedAt: Date.now(),
        paid: false,
        sessionId: null,
        rulesId,
        account,
        state: { ...state, account, timeZone },
      });
    } catch {
      // Without a saved copy, the trades would be lost at Stripe.
      setPayment("none");
      setBuyError("storage");
      return;
    }
    try {
      const url = await startCheckout(id);
      setReportId(id);
      // So that Back from Stripe reopens the same trades.
      window.history.replaceState(null, "", `${PATH}?report=${id}`);
      window.location.assign(url);
    } catch {
      setPayment("none");
      setBuyError("checkout");
    }
  };

  return {
    state,
    setState,
    rulesId,
    setRulesId,
    reportId,
    payment,
    paid,
    buyError,
    buy,
    savePaid,
    uploadPaid,
    sendTo,
    online: upload && upload.reportId === reportId ? upload.status : null,
    reset,
    retry: () => {
      if (reportId && sessionId) void verify(reportId, sessionId, false);
    },
  };
}
