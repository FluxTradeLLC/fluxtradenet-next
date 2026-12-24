import { readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test, type BrowserContext, type Page } from "@playwright/test";

const CSV = join(process.cwd(), "e2e", "fixtures", "trades.csv");
const SESSION = "cs_test_e2e";

type Verify = { status: number; body: object };
const PAID: Verify = { status: 200, body: { status: "paid" } };

type Emailed = { reportId: string; sessionId: string; fingerprint: string; email: string };
type Saved = { reportId: string; sessionId: string; rulesId: string; account: string; data: string };

/** Stands in for the saved reports. "good" is the pass from an emailed link. */
async function mockLibrary(context: BrowserContext, emailed: Emailed[] = []) {
  const saved = new Map<string, Saved>();
  await context.route("**/api/analyzer/reports/*", async (route) => {
    const request = route.request();
    const headers = {
      "Access-Control-Allow-Origin": new URL(request.headers()["origin"] ?? "http://localhost:3000").origin,
      "Access-Control-Allow-Credentials": "true",
      "Access-Control-Allow-Headers": "content-type, authorization",
    };
    if (request.method() === "OPTIONS") return route.fulfill({ status: 204, headers });
    const body = request.postDataJSON() as Saved & { access?: string | null };
    const action = request.url().split("/").at(-1);
    if (action === "save") {
      saved.set(body.reportId, body);
      return route.fulfill({ headers, json: { result: "saved" } });
    }
    if (action === "send") {
      emailed.push(body as unknown as Emailed);
      return route.fulfill({ headers, json: { ok: true } });
    }
    if (action === "shared") {
      const [report] = saved.values();
      const { rulesId, account, data } = report ?? {};
      return report && (body as { share?: string }).share === "pass"
        ? route.fulfill({ headers, json: { rulesId, account, data } })
        : route.fulfill({ status: 404, headers, json: { error: "No" } });
    }
    if (action === "email") return route.fulfill({ headers, json: { ok: true } });
    if (body.access !== "good") return route.fulfill({ status: 403, headers, json: { error: "No" } });
    if (action === "list") {
      const reports = [...saved.values()].map(({ reportId, account, rulesId }) => ({
        reportId,
        account,
        rulesId,
        createdAt: Date.now(),
      }));
      return route.fulfill({ headers, json: { reports } });
    }
    const report = saved.get(body.reportId)!;
    if (action === "delete") saved.delete(body.reportId);
    return route.fulfill({ headers, json: report });
  });
  return saved;
}

/** Stands in for the payment server and Stripe. Stripe's page is skipped. */
async function mockPayments(context: BrowserContext, answer: { verify: Verify }, returnQuery = `session_id=${SESSION}`) {
  const headers = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "*" };
  await context.route("**/api/analyzer/*", async (route) => {
    const request = route.request();
    if (request.method() === "OPTIONS") return route.fulfill({ status: 204, headers });
    if (request.url().endsWith("/checkout")) {
      const { reportId } = request.postDataJSON() as { reportId: string };
      const { origin } = new URL(request.headers()["origin"]);
      return route.fulfill({ headers, json: { url: `${origin}/analyzer?report=${reportId}&${returnQuery}` } });
    }
    return route.fulfill({ status: answer.verify.status, headers, json: answer.verify.body });
  });
}

async function upload(page: Page) {
  await page.goto("/analyzer");
  await page.getByLabel("NinjaTrader CSV files").setInputFiles(CSV);
  await expect(page.getByRole("heading", { name: /These trades|The result|can't be/ }).first()).toBeVisible();
}

async function chooseRealFirm(page: Page) {
  await page.getByLabel("Prop firm").selectOption("Topstep");
  await page.getByLabel("Account type").selectOption("topstep-50k");
}

const buy = (page: Page) => page.getByRole("button", { name: /Unlock the full report for \$19/ });
const statistics = (page: Page) => page.getByRole("heading", { name: "Statistics", exact: true });

test("sample data gives a free result and keeps the paid parts out of the page", async ({ page }) => {
  await page.goto("/analyzer");
  await page.getByRole("button", { name: "Try sample data" }).click();
  await expect(page.locator("#result-heading")).toBeVisible();
  await expect(page.getByRole("heading", { name: "What the full report adds" })).toBeVisible();
  await expect(buy(page)).toHaveCount(0);
  await expect(statistics(page)).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Pass odds" })).toHaveCount(0);
});

test("each click on the sample data makes up different trades", async ({ page }) => {
  await page.goto("/analyzer");
  const rows = page.locator("details table").first();
  await page.getByRole("button", { name: "Try sample data" }).click();
  await expect(page.locator("#result-heading")).toBeVisible();
  const first = await rows.textContent();
  await page.getByRole("button", { name: "Try another sample" }).click();
  await expect.poll(() => rows.textContent()).not.toBe(first);
});

test("the firm narrows the account types and keeps the account size", async ({ page }) => {
  await upload(page);
  await chooseRealFirm(page);
  await page.getByLabel("Prop firm").selectOption("FTMO Futures");
  await expect(page.getByLabel("Account type")).toHaveValue("ftmo-futures-50k-growth");
  await expect(page.locator("#rules option")).toHaveCount(6);
});

test("a paid report can be emailed anywhere, and the link shows only that report", async ({ page, context, browser }) => {
  await mockPayments(context, { verify: PAID });
  const emailed: Emailed[] = [];
  const library = await mockLibrary(context, emailed);
  await upload(page);
  await chooseRealFirm(page);
  await expect(page.getByLabel("Send it to")).toHaveCount(0);
  await buy(page).click();
  await expect(page.getByText(/Saved to your reports/)).toBeVisible();
  await expect(page.getByLabel("Send it to")).toHaveValue("");
  await page.getByLabel("Send it to").fill("friend@example.com");
  await page.getByRole("button", { name: "Send", exact: true }).click();
  await expect(page.getByText("Sent to friend@example.com.")).toBeVisible();
  const [[reportId]] = library;
  expect(emailed).toEqual([
    { reportId, sessionId: SESSION, email: "friend@example.com", fingerprint: expect.stringMatching(/^[0-9a-f]{64}$/) },
  ]);

  const result = await page.locator("#result-heading").textContent();
  const other = await browser.newContext({ baseURL: new URL(page.url()).origin, timezoneId: "Asia/Tokyo" });
  for (const [id, report] of library) (await mockLibrary(other)).set(id, report);
  const reader = await other.newPage();
  await reader.goto("/analyzer/shared#report=pass");
  await expect(reader.locator("#result-heading")).toHaveText(result!);
  await expect(statistics(reader)).toBeVisible();
  await expect(reader.getByLabel("Send it to")).toHaveCount(0);
  await reader.goto("/analyzer");
  await expect(reader.getByRole("heading", { name: "Reports in this browser" })).toHaveCount(0);
  await reader.goto("/analyzer/shared#report=old");
  await expect(reader.getByText("This link doesn't work.")).toBeVisible();
  await other.close();
});

test("upload, pay, and get the full report back, with trades sent only to save it", async ({ page, context }) => {
  const sent: string[] = [];
  context.on("request", (request) => sent.push(`${request.url()} ${request.postData() ?? ""}`));
  page.on("websocket", (socket) => socket.on("framesent", ({ payload }) => sent.push(String(payload))));
  await mockPayments(context, { verify: PAID });
  const library = await mockLibrary(context);

  await upload(page);
  await chooseRealFirm(page);
  const chosen = await page.locator("#rules").inputValue();
  await expect(statistics(page)).toHaveCount(0);
  await expect(page.getByText("No refunds.")).toBeVisible();
  await buy(page).click();

  await page.waitForURL(/session_id=/);
  await expect(page.getByText("Payment confirmed.")).toBeVisible();
  await expect(page.locator("#rules")).toHaveValue(chosen);
  for (const name of ["What decided the result", "Consistency", "Statistics", "Pass odds", "What-if tests"]) {
    await expect(page.getByRole("heading", { name, exact: true })).toBeVisible();
  }
  await expect(page.getByText(/simulated evaluations passed/)).toBeVisible();
  await expect(page.getByText(/Saved to your reports/)).toBeVisible();
  expect(library.size).toBe(1);

  await page.reload();
  await expect(statistics(page)).toBeVisible();

  await page.getByRole("button", { name: "Start over" }).click();
  await expect(statistics(page)).toHaveCount(0);
  await page.getByRole("link", { name: "Open", exact: true }).click();
  await expect(statistics(page)).toBeVisible();

  const [header, row] = readFileSync(CSV, "utf8").split(/\r?\n/).map((line) => line.split(","));
  const secrets = ["Account", "Instrument", "Entry price", "Exit price"].map((name) => row[header.indexOf(name)]);
  expect(secrets.every((secret) => secret?.length > 3)).toBe(true);
  secrets.push("trades.csv", "Market pos");
  const saves = sent.filter((request) => request.includes("/reports/save") && request.includes("{"));
  expect(saves.length).toBeGreaterThan(0);
  // Only after the payment was confirmed.
  const confirmed = sent.findIndex((request) => request.includes("/analyzer/verify") && request.includes("{"));
  expect(sent.indexOf(saves[0])).toBeGreaterThan(confirmed);
  const others = sent.filter((request) => !request.includes("/reports/save"));
  const payments = others.filter((request) => request.includes("/api/analyzer/") && request.includes("{"));
  expect(payments.length).toBeGreaterThan(1);
  for (const request of payments) {
    const body = JSON.parse(request.slice(request.indexOf("{"))) as object;
    expect(["reportId", "sessionId"]).toEqual(expect.arrayContaining(Object.keys(body)));
  }
  for (const request of others) {
    for (const secret of secrets) {
      expect(request).not.toContain(secret);
      expect(request).not.toContain(encodeURIComponent(secret));
    }
  }
});

test("a paid report opens on another device from an emailed link, and can be deleted", async ({ page, context, browser }) => {
  await mockPayments(context, { verify: PAID });
  const library = await mockLibrary(context);
  await upload(page);
  await chooseRealFirm(page);
  await buy(page).click();
  await expect(page.getByText(/Saved to your reports/)).toBeVisible();
  const result = await page.locator("#result-heading").textContent();

  // A new context shares nothing with the first, like another device. Its clock differs too.
  const other = await browser.newContext({ baseURL: new URL(page.url()).origin, timezoneId: "Asia/Tokyo" });
  await mockPayments(other, { verify: PAID });
  for (const [id, report] of library) (await mockLibrary(other)).set(id, report);
  const device = await other.newPage();
  await device.goto("/analyzer/reports");
  await device.getByLabel("The email address you paid with").fill("buyer@example.com");
  await device.getByRole("button", { name: "Email me a link" }).click();
  await expect(device.getByText(/If that address has paid reports/)).toBeVisible();

  await device.goto("/analyzer/reports#access=good");
  await device.getByRole("button", { name: "Open", exact: true }).click();
  await expect(statistics(device)).toBeVisible();
  await expect(device.locator("#result-heading")).toHaveText(result!);
  await expect(device.locator("#time-zone")).not.toHaveValue("Asia/Tokyo");

  await device.goto("/analyzer/reports");
  expect(new URL(device.url()).hash).toBe("");
  device.on("dialog", (dialog) => dialog.accept());
  await device.getByRole("button", { name: "Delete" }).click();
  await expect(device.getByText("There are none here.")).toBeVisible();
  await device.goto("/analyzer");
  await expect(device.getByRole("heading", { name: "Reports in this browser" })).toHaveCount(0);
  await other.close();
});

test("an expired link shows no reports and offers a new one", async ({ page, context }) => {
  await mockLibrary(context);
  await page.goto("/analyzer/reports#access=old");
  await expect(page.getByText("That link has expired.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Email me a link" })).toBeVisible();
});

test("a report that can't be saved online says so and still works", async ({ page, context }) => {
  await context.route("**/api/analyzer/reports/*", (route) => route.abort());
  await mockPayments(context, { verify: PAID });
  await upload(page);
  await chooseRealFirm(page);
  await buy(page).click();
  await expect(page.getByText(/isn't saved online yet/)).toBeVisible();
  await expect(statistics(page)).toBeVisible();
});

test("a canceled checkout brings the trades back, still locked", async ({ page, context }) => {
  await mockPayments(context, { verify: PAID }, "canceled=1");
  await upload(page);
  await chooseRealFirm(page);
  await buy(page).click();
  await expect(page.getByText("Checkout was canceled. You weren't charged.")).toBeVisible();
  await expect(buy(page)).toBeVisible();
  await expect(statistics(page)).toHaveCount(0);
});

for (const [name, verify, message] of [
  ["unpaid", { status: 200, body: { status: "unpaid" } }, "hasn't received this payment"],
  ["refunded", { status: 200, body: { status: "refunded" } }, "was refunded"],
  ["unknown", { status: 404, body: {} }, "couldn't find a payment"],
  ["unverifiable", { status: 502, body: {} }, "If you paid, don't pay again"],
] as [string, Verify, string][]) {
  test(`a payment that is ${name} keeps the report locked`, async ({ page, context }) => {
    await mockPayments(context, { verify });
    await upload(page);
    await chooseRealFirm(page);
    await buy(page).click();
    await expect(page.getByText(message)).toBeVisible();
    await expect(statistics(page)).toHaveCount(0);
  });
}

test("the server failing to start a checkout is explained", async ({ page, context }) => {
  await context.route("**/api/analyzer/*", (route) => route.abort());
  await upload(page);
  await chooseRealFirm(page);
  await buy(page).click();
  await expect(page.getByText("Checkout couldn't start, and you weren't charged.")).toBeVisible();
  await expect(buy(page)).toBeEnabled();
});

test("a paid link in another browser opens the report after the export is uploaded again", async ({ page, context }) => {
  await mockPayments(context, { verify: PAID });
  await mockLibrary(context);
  await page.goto(`/analyzer?report=${crypto.randomUUID()}&session_id=${SESSION}`);
  await expect(page.getByText("Your payment is confirmed, but these trades aren't saved")).toBeVisible();
  await page.getByLabel("NinjaTrader CSV files").setInputFiles(CSV);
  await expect(statistics(page)).toBeVisible();

  await page.emulateMedia({ media: "print" });
  await expect(statistics(page)).toBeVisible();
  await expect(page.locator("header")).toBeHidden();
  await expect(page.getByRole("heading", { name: "How to export your trades" })).toBeHidden();
});

test("a file that isn't a trade export is refused with advice", async ({ page }) => {
  await page.goto("/analyzer");
  await page.getByLabel("NinjaTrader CSV files").setInputFiles({
    name: "notes.csv",
    mimeType: "text/csv",
    buffer: Buffer.from("a,b\n1,2\n"),
  });
  await expect(page.getByText(/doesn't look like a NinjaTrader 8 Trades export/)).toBeVisible();
});

test("a rules page opens the analyzer with its evaluation chosen", async ({ page }) => {
  await page.goto("/analyzer/rules/topstep-50k");
  await page.getByRole("link", { name: "Check your trades" }).click();
  await page.getByLabel("NinjaTrader CSV files").setInputFiles(CSV);
  await expect(page.locator("#rules")).toHaveValue("topstep-50k");
});
