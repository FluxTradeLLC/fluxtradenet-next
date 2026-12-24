/**
 * Prints /analyzer/sample-report to the PDF that page offers. Needs the site
 * running, by default the development server.
 *
 *   npm run sample-pdf
 */
import { chromium } from "@playwright/test";

const site = process.env.E2E_BASE_URL ?? "http://localhost:3000";
const browser = await chromium.launch({ channel: "chrome" });
try {
  const page = await browser.newPage();
  await page.goto(`${site}/analyzer/sample-report`);
  // The last part to appear, because it is worked out in the background.
  await page.getByText(/We need at least/).waitFor({ timeout: 25_000 });
  await page.waitForLoadState("networkidle");
  await page.pdf({
    path: "public/analyzer-demo/sample-report.pdf",
    format: "Letter",
    // Fits the summary and the chart on the first page.
    scale: 0.75,
    margin: { top: "14mm", bottom: "14mm", left: "14mm", right: "14mm" },
    printBackground: true,
    tagged: true,
  });
} finally {
  await browser.close();
}
