import Link from "next/link";
import { INCLUDED, REPORT_PRICE } from "@/lib/analyzer/report-offer";
import { cardClass, Notice } from "./ui";
import type { BuyError } from "./useReport";

const ERRORS: Record<BuyError, string> = {
  storage:
    "This browser won't let us save your trades, so they would be lost during checkout. Private windows often block this. Try a normal window.",
  checkout: "Checkout couldn't start, and you weren't charged. Please try again in a minute.",
};

type Props = {
  /** There is no report to buy for made-up trades. */
  isSample: boolean;
  busy: boolean;
  error: BuyError | null;
  onBuy: () => void;
};

export function FullReportOffer({ isSample, busy, error, onBuy }: Props) {
  return (
    <section className={cardClass} aria-labelledby="offer-heading">
      <h2 id="offer-heading" className="text-xl font-bold text-white">
        What the full report adds
      </h2>
      <p className="mt-2 text-sm text-muted">
        <Link href="/analyzer/sample-report" className="underline hover:text-white" target="_blank">
          See a sample report
        </Link>
      </p>
      <ul className="mt-5 grid gap-x-8 gap-y-4 sm:grid-cols-2">
        {INCLUDED.map(([name, description]) => (
          <li key={name}>
            <p className="font-medium text-white">{name}</p>
            <p className="text-sm text-muted">{description}</p>
          </li>
        ))}
      </ul>
      <div className="mt-7 border-t border-border pt-6">
        {isSample ? (
          <p className="text-sm text-muted">
            These trades are made up. Upload your own export to buy a report.
          </p>
        ) : (
          <>
            <button
              type="button"
              className="btn-primary px-6 py-3 text-sm disabled:opacity-60"
              disabled={busy}
              onClick={onBuy}
            >
              {busy ? "Opening checkout…" : `Unlock the full report for $${REPORT_PRICE}`}
            </button>
            <p className="mt-3 max-w-prose text-sm text-muted">
              One payment for this account&apos;s uploaded trades, not a subscription. You pay on Stripe, which never
              sees your trades. Once you&apos;ve paid, the files you uploaded are saved on our server, so you can open the
              report on any device. You can delete it at any time.{" "}
              <strong className="text-white">No refunds.</strong> The{" "}
              <Link href="/analyzer/terms" className="underline hover:text-white" target="_blank">
                analyzer terms
              </Link>{" "}
              apply.
            </p>
          </>
        )}
        {error ? (
          <div role="alert" className="mt-4">
            <Notice tone="warning">{ERRORS[error]}</Notice>
          </div>
        ) : null}
      </div>
    </section>
  );
}
