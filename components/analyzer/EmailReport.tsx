"use client";

import { useUser } from "@clerk/nextjs";
import { useState, type FormEvent } from "react";
import { ApiError } from "@/lib/api";
import { cardClass, Field, inputClass, Notice } from "./ui";

type Props = {
  /** False while the latest changes are still being saved. */
  ready: boolean;
  onSend: (email: string) => Promise<unknown>;
};

/** Emails a link to the open report, to the user or anyone they choose. */
export function EmailReport({ ready, onSend }: Props) {
  const { user } = useUser();
  // Null until the user types, so the account's address can arrive later.
  const [typed, setTyped] = useState<string | null>(null);
  const [status, setStatus] = useState<"idle" | "sending" | "tooMany" | "failed" | { sentTo: string }>("idle");
  const email = typed ?? user?.primaryEmailAddress?.emailAddress ?? "";

  async function submit(event: FormEvent) {
    event.preventDefault();
    setStatus("sending");
    try {
      await onSend(email);
      setStatus({ sentTo: email });
    } catch (error) {
      setStatus(error instanceof ApiError && error.status === 429 ? "tooMany" : "failed");
    }
  }

  return (
    <form onSubmit={submit} className={`${cardClass} print:hidden`} aria-labelledby="email-report-heading">
      <h2 id="email-report-heading" className="text-lg font-semibold text-white">
        Email this report
      </h2>
      <div className="mt-4 grid max-w-2xl items-end gap-3 sm:grid-cols-[1fr_auto]">
        <Field id="email-report" label="Send it to">
          <input
            id="email-report"
            type="email"
            autoComplete="email"
            required
            maxLength={254}
            aria-describedby="email-report-note"
            className={inputClass}
            value={email}
            onChange={(event) => setTyped(event.target.value)}
          />
        </Field>
        <button
          type="submit"
          className="btn-secondary px-6 py-2.5 text-sm disabled:opacity-60"
          disabled={!ready || status === "sending"}
        >
          {status === "sending" ? "Sending…" : "Send"}
        </button>
      </div>
      <p id="email-report-note" className="mt-3 max-w-prose text-sm text-muted">
        We&apos;ll send a link that works for 30 days. Anyone who has it can see this report and the files you uploaded for
        it, including any other accounts in them.
      </p>
      <div role="status" className="mt-4 empty:hidden">
        {typeof status === "object" ? <Notice>Sent to {status.sentTo}. Check the spam folder if it isn&apos;t there.</Notice> : null}
        {status === "tooMany" ? (
          <Notice tone="warning">This report has been emailed 10 times in the last day. Try again tomorrow.</Notice>
        ) : null}
        {status === "failed" ? (
          <Notice tone="warning">The report couldn&apos;t be sent. Check the address, or try again in a minute.</Notice>
        ) : null}
      </div>
    </form>
  );
}
