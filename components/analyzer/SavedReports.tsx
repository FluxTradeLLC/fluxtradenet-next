"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { deleteReport, listPaidReports, type SavedReport } from "./reportStore";
import { cardClass } from "./ui";

/** Reports bought in this browser, other than the one already open. */
export function SavedReports({ openId }: { openId: string | null }) {
  const [reports, setReports] = useState<SavedReport[]>([]);

  useEffect(() => {
    // Without storage there is nothing to list.
    listPaidReports().then(setReports, () => {});
  }, [openId]);

  const others = reports.filter((report) => report.id !== openId);
  if (others.length === 0) return null;

  async function remove(report: SavedReport) {
    const question = `Delete the report for ${report.account} from this browser? This removes this browser's copy. The online one stays under "All your paid reports".`;
    if (!window.confirm(question)) return;
    await deleteReport(report.id);
    setReports((current) => current.filter((other) => other.id !== report.id));
  }

  return (
    <section className={`${cardClass} print:hidden`} aria-labelledby="saved-heading">
      <h2 id="saved-heading" className="text-lg font-semibold text-white">
        Reports in this browser
      </h2>
      <ul className="mt-4 divide-y divide-border">
        {others.map((report) => (
          <li key={report.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
            <span className="text-white">
              {report.account}
              <span className="ml-2 text-muted">{new Date(report.savedAt).toLocaleDateString("en-US")}</span>
            </span>
            <span className="flex gap-3">
              {/* A full page load, so the payment is checked again. */}
              <a className="btn-secondary px-4 py-2" href={`/analyzer?report=${report.id}`}>
                Open
              </a>
              <button type="button" className="px-2 py-2 text-muted hover:text-white" onClick={() => remove(report)}>
                Delete
              </button>
            </span>
          </li>
        ))}
      </ul>
      <Link href="/analyzer/reports" className="mt-3 inline-block text-sm text-muted underline hover:text-white">
        All your paid reports
      </Link>
    </section>
  );
}
