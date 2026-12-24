import type { AnalyzerState } from "@/lib/analyzer/state";

/** A report saved in this browser. Paid ones are also kept on our server. */
export interface SavedReport {
  id: string;
  savedAt: number;
  /** Set once Stripe has confirmed the payment. */
  paid: boolean;
  sessionId: string | null;
  rulesId: string;
  account: string;
  state: AnalyzerState;
}

const STORE = "reports";
/** Unpaid reports only exist to survive a trip to Stripe. */
const UNPAID_LIFETIME_MS = 7 * 24 * 60 * 60 * 1000;

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open("trade-analyzer", 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE, { keyPath: "id" });
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function run<T>(mode: IDBTransactionMode, work: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open();
  try {
    return await new Promise<T>((resolve, reject) => {
      const transaction = db.transaction(STORE, mode);
      const request = work(transaction.objectStore(STORE));
      // Waits for the commit, so a save is on disk before leaving the page.
      transaction.oncomplete = () => resolve(request.result);
      transaction.onerror = () => reject(transaction.error);
      transaction.onabort = () => reject(transaction.error);
    });
  } finally {
    db.close();
  }
}

export const saveReport = (report: SavedReport) => run("readwrite", (store) => store.put(report));
export const deleteReport = (id: string) => run("readwrite", (store) => store.delete(id));
export const getReport = (id: string): Promise<SavedReport | undefined> =>
  run("readonly", (store) => store.get(id));

/** Paid reports, newest first. Also clears out abandoned unpaid ones. */
export async function listPaidReports(): Promise<SavedReport[]> {
  const all: SavedReport[] = await run("readonly", (store) => store.getAll());
  const expired = all.filter((report) => !report.paid && Date.now() - report.savedAt > UNPAID_LIFETIME_MS);
  await Promise.all(expired.map((report) => deleteReport(report.id)));
  return all.filter((report) => report.paid).sort((a, b) => b.savedAt - a.savedAt);
}
