import { expect, test } from "@playwright/test";

test("emergency contacts work offline and clear together", async ({ page, context }) => {
  await page.goto("/tools/emergency-card/");
  await context.setOffline(true);
  const requests = [];
  page.on("request", request => requests.push(request.url()));
  await page.evaluate(() => { window.print = () => { window.printed = true; }; });
  await page.locator("#owner").fill("Lee");
  await page.locator("#contact").fill("Sam");
  await page.locator("#primary").fill("+1 (202) 555-0101");
  await page.locator("#backup").fill("202-555-0102");
  await expect(page.locator("#number")).toHaveText("+12025550101");
  await expect(page.locator("#second")).toHaveText("2025550102");
  await expect(page.locator("#qr svg")).toBeVisible();
  await page.locator("#primary").fill("bad");
  await expect(page.locator("#qr svg")).toHaveCount(0);
  await page.getByRole("button", { name: /Print/ }).click();
  expect(await page.evaluate(() => window.printed)).toBeFalsy();
  await page.locator("#primary").fill("+12025550101");
  await page.getByRole("button", { name: /Print/ }).click();
  expect(await page.evaluate(() => window.printed)).toBe(true);
  await page.getByRole("button", { name: "Clear" }).click();
  await expect(page.locator("#qr svg")).toHaveCount(0);
  await expect(page.locator("article")).not.toContainText(/Lee|Sam|555/);
  expect(requests).toEqual([]);
});
