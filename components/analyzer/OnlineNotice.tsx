import Link from "next/link";
import type { ReactNode } from "react";
import { Notice } from "./ui";
import type { OnlineStatus } from "./useReport";

type Props = { status: OnlineStatus | null; onRetry: () => void };

/** Says whether a paid report can be opened again from another device. */
export function OnlineNotice({ status, onRetry }: Props) {
  if (status === null) return null;
  const library = (
    <Link href="/analyzer/reports" className="underline hover:text-white">
      your reports
    </Link>
  );
  const messages: Record<OnlineStatus, ReactNode> = {
    saving: "Saving your report…",
    saved: <>Saved to {library}. You can open it on any device with the email address you paid with.</>,
    failed: (
      <>
        This report isn&apos;t saved online yet. It&apos;s still in this browser.
        <button type="button" className="ml-1 underline hover:text-white" onClick={onRetry}>
          Try again
        </button>
      </>
    ),
    tooBig: "This export is too big to save online. It's kept in this browser only, so save the PDF too.",
    different: (
      <>
        This payment covers other trades, which are still in {library}. The ones shown here aren&apos;t saved online.
      </>
    ),
    deleted: "You deleted this report from our server. This copy is only in this browser.",
  };
  const fine = status === "saving" || status === "saved";
  return (
    <div role="status" className="print:hidden">
      <Notice tone={fine ? "info" : "warning"}>{messages[status]}</Notice>
    </div>
  );
}
