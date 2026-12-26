import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test("the privacy policy is accessible, fits a phone and opens the cookie choices", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/privacy");
  await expect(page.locator("h1")).toHaveText("Privacy Policy");
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);
  const { violations } = await new AxeBuilder({ page }).include("main").analyze();
  expect(violations.map(({ id, nodes }) => `${id}: ${nodes[0].html}`)).toEqual([]);
  await page.getByRole("main").getByRole("button", { name: "Cookie settings" }).click();
  await expect(page.getByRole("region", { name: "Cookie choices" })).toBeVisible();
});

for (const path of ["/signin", "/signup", "/downloads/indicator-pack", "/support"]) {
  test(`${path} links to the privacy policy next to its form`, async ({ page }) => {
    await page.goto(path);
    await expect(page.getByRole("main").getByRole("link", { name: /Privacy Policy/ }).first()).toBeVisible();
  });
}
