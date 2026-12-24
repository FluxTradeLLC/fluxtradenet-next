import { InfoPage } from "@/components/analyzer/InfoPage";
import { ReportLibrary } from "@/components/analyzer/ReportLibrary";
import { loadSiteRules } from "@/lib/analyzer/load-rules";
import { pageMetadata } from "@/lib/seo";

const page = {
  path: "/analyzer/reports",
  title: "Your Trade Analyzer Reports | FluxTrade",
  description: "Open the Trade Analyzer reports you have paid for, on any device.",
  // Personal, so there is nothing here for a search to find.
  index: false,
};
export const metadata = pageMetadata(page);

export default function AnalyzerReportsPage() {
  const names = Object.fromEntries(loadSiteRules().map((rules) => [rules.id, `${rules.firm} ${rules.accountName}`]));
  return (
    <InfoPage
      path={page.path}
      crumb="Your reports"
      title="Your reports"
      description="Open a full report you've paid for, on any device."
    >
      <ReportLibrary names={names} />
    </InfoPage>
  );
}
