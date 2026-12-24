"use client";

import { useAuth } from "@clerk/nextjs";
import Link from "next/link";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { returnAfterSignIn } from "@/lib/after-sign-in";
import { contentLinkClass } from "@/lib/content-ui";
import {
  deleteOnline,
  emailLink,
  listOnline,
  openOnline,
  type OnlineReport,
  type OpenResult,
} from "./onlineReports";
import { cardClass, Field, inputClass, Notice } from "./ui";

const ACCESS_KEY = "analyzer-access";

/** The pass from an emailed link. Moved out of the address, and kept for this tab only. */
function readAccess(): string | null {
  const linked = new URLSearchParams(window.location.hash.slice(1)).get("access");
  try {
    if (!linked) return sessionStorage.getItem(ACCESS_KEY);
    sessionStorage.setItem(ACCESS_KEY, linked);
    window.history.replaceState(null, "", window.location.pathname);
  } catch {
    // Without storage, the pass stays in the address.
  }
  return linked;
}

type View =
  | { status: "loading" }
  | { status: "failed" }
  | { status: "locked"; expired: boolean }
  | { status: "open"; reports: OnlineReport[]; access: string | null };

const OPEN_ERRORS: Record<Exclude<OpenResult, "ready">, string> = {
  refunded: "This payment was refunded, so the full report is locked.",
  notFound: "This report can't be opened. Your link may have expired, so ask for a new one below.",
  storage: "This browser won't let us store the report, which private windows often block. Try a normal window.",
};

/** Paid reports kept on our server, for whoever can show they own them. */
export function ReportLibrary({ names }: { names: Record<string, string> }) {
  const { isLoaded, isSignedIn } = useAuth();
  const [view, setView] = useState<View>({ status: "loading" });

  const load = useCallback(async () => {
    const access = readAccess();
    try {
      const reports = await listOnline(access);
      setView(reports ? { status: "open", reports, access } : { status: "locked", expired: access !== null });
    } catch {
      setView({ status: "failed" });
    }
  }, []);

  useEffect(() => {
    // Signing in counts as proof too, so wait until that is known.
    if (!isLoaded) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- only after a request
    void load();
    // A second emailed link, opened in this tab, only changes the address.
    window.addEventListener("hashchange", load);
    return () => window.removeEventListener("hashchange", load);
  }, [isLoaded, isSignedIn, load]);

  if (view.status === "loading") {
    return (
      <p role="status" className="mt-8 text-muted">
        Looking for your reports…
      </p>
    );
  }

  return (
    <div className="mt-8 space-y-6">
      {view.status === "failed" ? (
        <Notice tone="warning">
          We couldn&apos;t reach your reports just now.
          <button type="button" className="ml-1 underline hover:text-white" onClick={() => void load()}>
            Try again
          </button>
        </Notice>
      ) : null}
      {view.status === "locked" && view.expired ? (
        <Notice tone="warning">That link has expired. Ask for a new one below.</Notice>
      ) : null}
      {view.status === "open" ? (
        <ReportList
          key={view.reports.map((report) => report.reportId).join()}
          initial={view.reports}
          access={view.access}
          names={names}
        />
      ) : null}
      {view.status === "open" && view.reports.length > 0 ? null : <EmailForm />}
      {isSignedIn ? null : (
        <p className="text-muted">
          You can also{" "}
          <Link href="/signin" className={contentLinkClass} onClick={() => returnAfterSignIn("/analyzer/reports")}>
            sign in
          </Link>{" "}
          or{" "}
          <Link href="/signup" className={contentLinkClass} onClick={() => returnAfterSignIn("/analyzer/reports")}>
            create an account
          </Link>
          . A report you open or buy while signed in is added to your account.
        </p>
      )}
    </div>
  );
}

type ListProps = { initial: OnlineReport[]; access: string | null; names: Record<string, string> };

function ReportList({ initial, access, names }: ListProps) {
  const [reports, setReports] = useState(initial);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function open(report: OnlineReport) {
    setBusy(report.reportId);
    setError(null);
    try {
      const result = await openOnline(report.reportId, access);
      if (result === "ready") {
        // A full page load, so the payment is checked again.
        window.location.assign(`/analyzer?report=${report.reportId}`);
        return;
      }
      setError(OPEN_ERRORS[result]);
    } catch {
      setError("The report couldn't be opened just now. Please try again in a minute.");
    }
    setBusy(null);
  }

  async function remove(report: OnlineReport) {
    const question = `Delete the report for ${report.account} from our server and this browser? You can't undo this or get a refund for it.`;
    if (!window.confirm(question)) return;
    setBusy(report.reportId);
    setError(null);
    try {
      await deleteOnline(report.reportId, access);
      setReports((current) => current.filter((other) => other.reportId !== report.reportId));
    } catch {
      setError("The report couldn't be deleted just now. Please try again in a minute.");
    }
    setBusy(null);
  }

  return (
    <section className={cardClass} aria-labelledby="library-heading">
      <h2 id="library-heading" className="text-xl font-bold text-white">
        Paid reports
      </h2>
      {error ? (
        <div role="alert" className="mt-4">
          <Notice tone="warning">{error}</Notice>
        </div>
      ) : null}
      {reports.length === 0 ? (
        <p className="mt-3 max-w-prose text-muted">
          There are none here. If you paid with a different email address, get a link sent to that one.
        </p>
      ) : (
        <>
          <ul className="mt-4 divide-y divide-border">
            {reports.map((report) => (
              <li key={report.reportId} className="flex flex-wrap items-center justify-between gap-3 py-4 text-sm">
                <span>
                  <span className="font-medium text-white">{report.account}</span>
                  <span className="mt-1 block text-muted">
                    {names[report.rulesId] ? `${names[report.rulesId]}, ` : ""}
                    bought {new Date(report.createdAt).toLocaleDateString("en-US", { dateStyle: "long" })}
                  </span>
                </span>
                <span className="flex gap-3">
                  <button
                    type="button"
                    className="btn-secondary px-4 py-2 disabled:opacity-60"
                    disabled={busy !== null}
                    onClick={() => void open(report)}
                  >
                    {busy === report.reportId ? "Working…" : "Open"}
                  </button>
                  <button
                    type="button"
                    className="px-2 py-2 text-muted hover:text-white disabled:opacity-60"
                    disabled={busy !== null}
                    onClick={() => void remove(report)}
                  >
                    Delete
                  </button>
                </span>
              </li>
            ))}
          </ul>
          <p className="mt-4 text-sm text-muted">
            Opening a report saves a copy in this browser. On a shared computer, delete that copy on the analyzer page
            when you&apos;re done.
          </p>
        </>
      )}
    </section>
  );
}

function EmailForm() {
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<"idle" | "sending" | "sent" | "failed">("idle");

  async function submit(event: FormEvent) {
    event.preventDefault();
    setStatus("sending");
    try {
      await emailLink(email);
      setStatus("sent");
    } catch {
      setStatus("failed");
    }
  }

  return (
    <form onSubmit={submit} className={cardClass} aria-labelledby="email-heading">
      <h2 id="email-heading" className="text-xl font-bold text-white">
        Get a link by email
      </h2>
      <div className="mt-5 max-w-md">
        <Field id="report-email" label="The email address you paid with">
          <input
            id="report-email"
            type="email"
            autoComplete="email"
            required
            maxLength={254}
            className={inputClass}
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
        </Field>
      </div>
      <button type="submit" className="btn-primary mt-5 px-6 py-3 text-sm disabled:opacity-60" disabled={status === "sending"}>
        {status === "sending" ? "Sending…" : "Email me a link"}
      </button>
      <div role="status" className="mt-4 empty:hidden">
        {status === "sent" ? (
          <Notice>
            If that address has paid reports, a link is on its way. It works for 60 minutes. Check your spam folder if
            you don&apos;t see it, and wait a minute before asking again.
          </Notice>
        ) : null}
        {status === "failed" ? (
          <Notice tone="warning">The link couldn&apos;t be sent. Check the address, or try again in a minute.</Notice>
        ) : null}
      </div>
    </form>
  );
}
