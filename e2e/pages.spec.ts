import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const cors = {
  "Access-Control-Allow-Origin": new URL(process.env.E2E_BASE_URL ?? "http://localhost:3000").origin,
  "Access-Control-Allow-Credentials": "true",
  "Access-Control-Allow-Headers": "content-type, authorization",
};
const SITE = "https://www.fluxtrade.net";
const PAGES = [
  "/analyzer",
  "/analyzer/methodology",
  "/analyzer/sample-report",
  "/analyzer/pricing",
  "/analyzer/privacy",
  "/analyzer/terms",
  "/analyzer/disclaimer",
  "/analyzer/rules/topstep",
  "/analyzer/rules/lucid-trading",
  "/analyzer/rules/bulenox",
  "/analyzer/rules/apex-50k-eod",
  "/analyzer/rules/topstep-50k",
  "/analyzer/rules/ftmo-futures-50k-pro",
  "/analyzer/rules/lucid-50k-daily-intraday-40",
  "/analyzer/rules/take-profit-trader-50k-eod",
  "/analyzer/rules/my-funded-futures-5k-signature",
];
/** Personal, so kept out of search results. */
const PRIVATE = ["/analyzer/shared"];

for (const path of [...PAGES, ...PRIVATE]) {
  test(`${path} is readable, accessible and fits a phone`, async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto(path);
    await expect(page.locator("h1")).toHaveCount(1);
    await expect(page.locator("main")).toContainText("Not affiliated with any prop firm");
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(0);
    const { violations } = await new AxeBuilder({ page }).include("main").analyze();
    expect(violations.map(({ id, nodes }) => `${id}: ${nodes[0].html}`)).toEqual([]);
  });
}

test("each page has its own title and description, a www canonical and valid structured data", async ({ request }) => {
  const titles = new Set<string>();
  const descriptions = new Set<string>();
  for (const path of PAGES) {
    // The raw HTML, as a crawler that doesn't run scripts gets it.
    const html = await (await request.get(path)).text();
    const find = (pattern: RegExp) => html.match(pattern)?.[1] ?? "";
    titles.add(find(/<title>(.*?)<\/title>/));
    descriptions.add(find(/<meta name="description" content="(.*?)"/));
    expect(find(/<link rel="canonical" href="(.*?)"/)).toBe(`${SITE}${path}`);
    expect(html).toMatch(/<h1[^>]*>[^<]+/);
    const data = JSON.parse(find(/<script type="application\/ld\+json">(.*?)<\/script>/));
    expect(data["@context"]).toBe("https://schema.org");
  }
  expect(titles.size).toBe(PAGES.length);
  expect(descriptions.size).toBe(PAGES.length);
  expect(titles).not.toContain("");
  expect(descriptions).not.toContain("");
});

test("the sitemap lists only working, indexable www pages", async ({ request }) => {
  // A development server compiles each page on its first visit.
  test.setTimeout(120_000);
  const xml = await (await request.get("/sitemap.xml")).text();
  const urls = [...xml.matchAll(/<loc>(.*?)<\/loc>/g)].map((match) => match[1]);
  expect(urls).toContain(`${SITE}/analyzer`);
  // One at a time, because a development server can stall on all of them at once.
  for (const url of urls) {
    expect(url.startsWith(`${SITE}/`), url).toBe(true);
    const response = await request.get(url.slice(SITE.length));
    expect(response.status(), url).toBe(200);
    const html = await response.text();
    expect(html, url).not.toMatch(/<meta name="robots" content="[^"]*noindex/);
    // Each page names the same address the sitemap does.
    for (const pattern of [/<link rel="canonical" href="(.*?)"/, /<meta property="og:url" content="(.*?)"/]) {
      expect(new URL(html.match(pattern)?.[1] ?? "about:blank").href, url).toBe(url);
    }
    expect(html, url).toContain(`<meta property="og:image" content="${SITE}/social-preview.png"`);
    expect(html, url).toContain(`<meta name="twitter:image" content="${SITE}/social-preview.png"`);
  }
  const image = await request.get("/social-preview.png");
  expect(image.headers()["content-type"]).toBe("image/png");
  expect(await (await request.get("/robots.txt")).text()).toContain(`Sitemap: ${SITE}/sitemap.xml`);
});

test("each rules page says how its source was checked", async ({ page }) => {
  await page.goto("/analyzer/rules/topstep-50k");
  await expect(page.getByText(/We read them on the firm's own rules page on \w+ \d+, \d{4}\./)).toBeVisible();
  await page.goto("/analyzer/rules/tradeify-50k-growth");
  await expect(page.getByText(/excerpts of the firm's own rules page on .*, but haven't read that page in full\./)).toBeVisible();
});

test("a firm's page lists its accounts, and each links back", async ({ page }) => {
  await page.goto("/analyzer/rules/topstep");
  const row = page.getByRole("row").filter({ has: page.getByRole("link", { name: "$50K Trading Combine", exact: true }) });
  await expect(row).toContainText("$2,000, trailing each day's close");
  await expect(row).toContainText("Best day at most 55%");
  await row.getByRole("link").click();
  await expect(page).toHaveURL(/topstep-50k$/);
  await page.getByRole("link", { name: "Compare every Topstep account" }).click();
  await expect(page).toHaveURL(/rules\/topstep$/);
});

test("an account's page dates its rules and says how similar accounts differ", async ({ page }) => {
  await page.goto("/analyzer/rules/lucid-50k-flex-40");
  await expect(page.getByText(/Rules last checked on \w+ \d+, \d{4}\./)).toBeVisible();
  const other = page.getByRole("listitem").filter({ has: page.getByRole("link", { name: /LucidFlex, 50%/ }) });
  await expect(other).toContainText("at most 40% of total profit (there: Best day at most 50% of total profit)");
});

test("the footer links to the sitemap and the blog, whose posts link to the analyzer", async ({ page }) => {
  await page.goto("/blog");
  const footer = page.getByRole("contentinfo");
  await expect(footer.getByRole("link", { name: "Sitemap" })).toHaveAttribute("href", "/sitemap.xml");
  await expect(footer.getByRole("link", { name: "Blog" })).toHaveAttribute("href", "/blog");
  await expect(page.locator("main article")).toHaveCount(12);
  await page.getByRole("article").filter({ hasText: "Drawdown Trap" }).getByRole("link").click();
  await expect(page.locator("main").getByRole("link", { name: /Trade Analyzer/ })).toHaveAttribute("href", "/analyzer");
});

test("every listed blog post is accessible, fits a phone and links to pages that exist", async ({ page, request }) => {
  test.setTimeout(180_000);
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/blog");
  const hrefs = (selector: string) =>
    page.locator(selector).evaluateAll((links) => links.map((link) => link.getAttribute("href")!));
  const links = new Set<string>();
  for (const post of await hrefs("main article a")) {
    await page.goto(post);
    await expect(page.locator("h1")).toHaveCount(1);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow, post).toBeLessThanOrEqual(0);
    const { violations } = await new AxeBuilder({ page }).include("main article").analyze();
    expect(violations.map(({ id, nodes }) => `${post} ${id}: ${nodes[0].html}`)).toEqual([]);
    for (const href of await hrefs("main article a")) links.add(href);
  }
  for (const href of links) expect((await request.get(href)).status(), href).toBe(200);
});

test("an evaluation without a rule file is not found", async ({ request }) => {
  expect((await request.get("/analyzer/rules/no-such-firm")).status()).toBe(404);
});

test("the sample report offers its PDF", async ({ page, request }) => {
  await page.goto("/analyzer/sample-report");
  await expect(page.getByRole("heading", { name: "These trades would have passed" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Statistics", exact: true })).toBeVisible();
  const href = await page.getByRole("link", { name: "Download the PDF" }).getAttribute("href");
  const pdf = await request.get(href!);
  expect(pdf.headers()["content-type"]).toContain("application/pdf");
  expect((await pdf.body()).subarray(0, 5).toString()).toBe("%PDF-");
});

for (const width of [1024, 1280]) {
  test(`the top bar links to the analyzer and fits at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 700 });
    await page.goto("/analyzer/pricing");
    const link = page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "FREE Trade Analyzer" });
    await expect(link).toHaveAttribute("href", "/analyzer");
    const heights = await page.locator("header nav a").evaluateAll((links) => links.map((a) => a.clientHeight || a.getBoundingClientRect().height));
    expect(Math.max(...heights)).toBeLessThan(30);
  });
}

test("the reports page is accessible and kept out of search results", async ({ page, request }) => {
  await page.route("**/api/analyzer/reports/list", (route) =>
    route.fulfill({ status: 403, headers: cors, json: { error: "Open the link in your email." } }),
  );
  await page.goto("/analyzer/reports");
  await expect(page.getByRole("heading", { name: "Get a link by email" })).toBeVisible();
  const { violations } = await new AxeBuilder({ page }).include("main").analyze();
  expect(violations.map(({ id }) => id)).toEqual([]);
  expect(await (await request.get("/analyzer/reports")).text()).toMatch(/<meta name="robots" content="noindex/);
});

test("an emailed report is kept out of search results", async ({ request }) => {
  expect(await (await request.get("/analyzer/shared")).text()).toMatch(/<meta name="robots" content="noindex/);
});
