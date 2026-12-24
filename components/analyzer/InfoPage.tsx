import Link from "next/link";
import type { ReactNode } from "react";
import { Footer } from "@/components/Footer";
import { Header } from "@/components/Header";
import { ContentPageLayout } from "@/components/layout/ContentPageLayout";
import { contentLinkClass, contentSubheading } from "@/lib/content-ui";
import { breadcrumbs } from "@/lib/seo";

export const DISCLAIMER =
  "Estimate based on uploaded trades. Not financial advice. Not affiliated with any prop firm. Verify current rules with the firm.";
export const CONTACT_EMAIL = "grant@fluxtrade.net";

const PAGES = [
  ["How it works", "/analyzer/methodology"],
  ["Sample report", "/analyzer/sample-report"],
  ["Pricing", "/analyzer/pricing"],
  ["Your reports", "/analyzer/reports"],
  ["Privacy", "/analyzer/privacy"],
  ["Terms", "/analyzer/terms"],
  ["Disclaimer", "/analyzer/disclaimer"],
];

export function JsonLd({ data }: { data: object }) {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }}
    />
  );
}

export function AnalyzerNav() {
  return (
    <nav aria-label="About the analyzer" className="flex flex-wrap gap-x-6 gap-y-3 text-sm">
      {PAGES.map(([name, href]) => (
        <Link key={href} href={href} className={contentLinkClass}>
          {name}
        </Link>
      ))}
    </nav>
  );
}

export function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-10 max-w-3xl">
      <h2 className={contentSubheading}>{title}</h2>
      <div className="mt-4 space-y-4 leading-relaxed text-muted">{children}</div>
    </section>
  );
}

type Props = {
  path: string;
  crumb: string;
  /** The page between this one and the analyzer, as [name, path]. */
  parent?: [string, string];
  title: string;
  description: string;
  toolHref?: string;
  children: ReactNode;
};

/** The frame shared by every page about the analyzer. */
export function InfoPage({ path, crumb, parent, title, description, toolHref = "/analyzer", children }: Props) {
  return (
    <>
      <JsonLd
        data={breadcrumbs([
          ["Trade Analyzer", "/analyzer"],
          ...(parent ? [parent] : []),
          [crumb, path],
        ])}
      />
      <Header />
      <main>
        <ContentPageLayout title={title} description={description} maxWidth="max-w-5xl" centered={false}>
          <Link href={toolHref} className="btn-primary px-6 py-3 text-sm">
            Check your trades
          </Link>
          {children}
          <div className="mt-12 border-t border-border pt-6">
            <p className="mb-5 text-sm text-muted">{DISCLAIMER}</p>
            <AnalyzerNav />
          </div>
        </ContentPageLayout>
      </main>
      <Footer />
    </>
  );
}
