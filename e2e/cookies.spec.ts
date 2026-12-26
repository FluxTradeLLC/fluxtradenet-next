import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

// A first visit, with the cookie question not answered yet.
test.use({ storageState: { cookies: [], origins: [] } });

/** Stands in for Netlify, which knows the visitor's country. Null is a failure. */
const visitFrom = async (page: Page, country: string | null) => {
  await page.route("**/visitor-country", (route) =>
    country ? route.fulfill({ json: { country } }) : route.fulfill({ status: 500 }),
  );
  const answered = page.waitForResponse("**/visitor-country");
  await page.goto("/analyzer/terms");
  await answered;
};
const bannerOn = (page: Page) => page.getByRole("region", { name: "Cookie choices" });
const settingsOn = (page: Page) => page.getByRole("button", { name: "Cookie settings" });

for (const answer of ["Accept", "Decline"]) {
  test(`${answer} closes the cookie banner for good, until it's reopened from the footer`, async ({ page }) => {
    await visitFrom(page, "DE");
    await bannerOn(page).getByRole("button", { name: answer }).click();
    await expect(bannerOn(page)).toBeHidden();
    await page.reload();
    await expect(settingsOn(page)).toBeVisible();
    await expect(bannerOn(page)).toBeHidden();
    await settingsOn(page).click();
    await expect(bannerOn(page)).toBeVisible();
  });
}

test("the cookie banner shows when the country can't be found", async ({ page }) => {
  await visitFrom(page, null);
  await expect(bannerOn(page)).toBeVisible();
});

test("outside Europe there's no cookie banner, but cookies can be turned off", async ({ page }) => {
  await visitFrom(page, "US");
  // Long enough for a wrongly shown banner to appear.
  await page.waitForTimeout(500);
  await expect(bannerOn(page)).toBeHidden();
  await settingsOn(page).click();
  await expect(bannerOn(page)).toContainText("cookies are on");
  await bannerOn(page).getByRole("button", { name: "Decline" }).click();
  await settingsOn(page).click();
  await expect(bannerOn(page)).toContainText("stay off");
});

test("the cookie banner is accessible and fits a phone", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 667 });
  await visitFrom(page, "GB");
  await expect(bannerOn(page)).toBeVisible();
  const box = (await bannerOn(page).boundingBox())!;
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(375);
  expect(box.height).toBeLessThan(667 / 2);
  const { violations } = await new AxeBuilder({ page }).include('[aria-label="Cookie choices"]').analyze();
  expect(violations.map(({ id, nodes }) => `${id}: ${nodes[0].html}`)).toEqual([]);
});
