import Link from "next/link";
import type { ReactNode } from "react";
import { contentLinkClass } from "@/lib/content-ui";

/** Points a prop firm article at the free analyzer. The text leads into the link. */
export function AnalyzerLink({ children }: { children: ReactNode }) {
  return (
    <p className="mb-4 leading-relaxed text-muted">
      {children}{" "}
      <Link href="/analyzer" className={contentLinkClass}>
        Check your trades with the free prop firm Trade Analyzer
      </Link>
      .
    </p>
  );
}
