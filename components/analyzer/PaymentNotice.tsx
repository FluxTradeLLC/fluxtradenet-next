import Link from "next/link";
import { Notice } from "./ui";
import type { PaymentStatus } from "./useReport";

type Props = { payment: PaymentStatus; hasTrades: boolean; onRetry: () => void };

/** Says where the payment stands after coming back from Stripe. */
export function PaymentNotice({ payment, hasTrades, onRetry }: Props) {
  const retry = (
    <button type="button" className="ml-1 underline hover:text-white" onClick={onRetry}>
      Check again
    </button>
  );
  if (payment === "checking") return <Notice>Confirming your payment with Stripe…</Notice>;
  if (payment === "canceled") return <Notice>Checkout was canceled. You weren&apos;t charged.</Notice>;
  if (payment === "unreachable") {
    return (
      <Notice tone="warning">
        We couldn&apos;t confirm your payment just now. If you paid, don&apos;t pay again.{retry}
      </Notice>
    );
  }
  if (payment === "unpaid") {
    return <Notice tone="warning">Stripe hasn&apos;t received this payment, so the report is still locked.{retry}</Notice>;
  }
  if (payment === "refunded") {
    return <Notice tone="warning">This payment was refunded, so the full report is locked.</Notice>;
  }
  if (payment === "notFound") {
    return (
      <Notice tone="warning">
        We couldn&apos;t find a payment for this report. If you were charged, contact support with your Stripe receipt.
      </Notice>
    );
  }
  if (payment === "paid") {
    return hasTrades ? (
      <Notice>
        Payment confirmed.{" "}
        <a className="text-white underline" href="#full-report">
          Go to your full report
        </a>
      </Notice>
    ) : (
      <Notice tone="warning">
        Your payment is confirmed, but these trades aren&apos;t saved in this browser. Open the report from{" "}
        <Link className="text-white underline" href="/analyzer/reports">
          your reports
        </Link>
        , or upload the same export again. You won&apos;t be charged again.
      </Notice>
    );
  }
  return null;
}
