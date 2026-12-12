import { test, expect } from "@playwright/test";
const base = process.env.COMMUNITY_URL || "/tools/community/";
const endpoint = "https://nymrel-safereturn.johnsonjjalen.workers.dev/";
async function prepare(page) {
  await page.goto(base + "#safereturn");
  await page.fill("#phone", "2025550101");
  await page.fill("#destination", "Private place");
  await page.fill("#ifLate", "Private instructions");
  const due = await page.evaluate(() => {
    const d = new Date(Date.now() + 3600000);
    return new Date(+d - d.getTimezoneOffset() * 60000)
      .toISOString()
      .slice(0, 16);
  });
  await page.fill("#returnTime", due);
  await page.click("#trip button");
  await page.click("#createTimer");
  await expect(page.locator("#watchLink")).toBeVisible();
}
test("consenting contact sees extension, overdue prompts, connection failure and arrival", async ({
  page,
  browser,
}) => {
  const guest = await browser.newPage({ timezoneId: "Asia/Tokyo" });
  let due,
    state = "waiting",
    offset = -60000,
    reads = 0,
    failed = false;
  const requests = [];
  for (const tab of [page, guest])
    await tab.route(endpoint, async (route) => {
      const data = route.request().postDataJSON();
      requests.push(data);
      if (data.action === "read") reads++;
      if (failed) return route.abort();
      if (data.due) due = data.due;
      if (data.action === "arrived") state = data.action;
      await route.fulfill({
        headers: { "access-control-allow-origin": "*" },
        json: { state, due, now: due + offset },
      });
    });
  await prepare(page);
  const initial = due;
  const link = await page.inputValue("#watchLink");
  expect(link).not.toContain(requests[0].key);
  await guest.goto(link);
  await expect(guest.locator("#watchStart")).toBeVisible();
  expect(reads).toBe(0);
  await guest.click("#watchStart");
  const status = guest.locator("#watchStatus");
  await expect(status).toContainText("Waiting");
  const poll = () =>
    guest.evaluate(() => window.dispatchEvent(new Event("online")));
  await page.click("#delay");
  expect(due).toBe(initial);
  await page.click("#accepted");
  await expect(page.locator("#extension")).toBeHidden();
  expect(due).toBe(initial + 1800000);
  offset = 0;
  await poll();
  await expect(status).toContainText("Contact the sender now");
  await expect(guest.locator("#watchTime")).toContainText("GMT+9");
  offset = 900000;
  await poll();
  await expect(status).toContainText("agreed plan");
  failed = true;
  await poll();
  await expect(status).toContainText("unavailable");
  await page.click("#markSafe");
  await expect(page.locator("#sharingState")).toContainText("unconfirmed");
  failed = false;
  await page.click("#markSafe");
  await expect(page.locator("#sharingState")).toContainText("Arrival recorded");
  await poll();
  await expect(status).toContainText("Arrival recorded");
  expect(JSON.stringify(requests)).not.toMatch(/2025550101|Private/);
  await guest.close();
});
test("recover control after reload and cancel the shared plan", async ({
  page,
}) => {
  let due;
  await page.route(endpoint, async (route) => {
    const data = route.request().postDataJSON();
    due ??= data.due;
    await route.fulfill({
      headers: { "access-control-allow-origin": "*" },
      json: {
        state: data.action === "cancelled" ? "cancelled" : "waiting",
        due,
        now: Date.now(),
      },
    });
  });
  await prepare(page);
  const link = await page.inputValue("#watchLink");
  await page.reload();
  await expect(page.locator("#watchLink")).toHaveValue(link);
  await page.click("#cancelTimer");
  await expect(page.locator("#sharingState")).toContainText("cancelled");
  await page.reload();
  await expect(page.locator("#watchLink")).toBeHidden();
  expect(
    await page.evaluate(() => sessionStorage.getItem("safereturn.active")),
  ).toBeNull();
});
