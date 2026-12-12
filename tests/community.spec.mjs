import { test, expect } from "@playwright/test";
import { readFile } from "node:fs/promises";

const base = process.env.COMMUNITY_URL || "/tools/community/";

test("all six tools open without overflow and preserve tab state", async ({
  page,
}) => {
  await page.goto(base);
  await expect(page.locator(".tile")).toHaveCount(6);
  for (let i = 0; i < 6; i++) {
    await page.locator(".tile").nth(i).click();
    await expect(page.locator("#back")).toBeVisible();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    if (i === 0) {
      await page.selectOption("#language", "Español");
      await expect(page.locator("#phrase")).toContainText("Necesito ayuda");
      await page.fill("#near", "School gate");
    }
    await page.click("#back");
    await expect(page.locator("#home")).toBeVisible();
  }
  await page.locator(".tile").first().click();
  await expect(page.locator("#plan")).toContainText("School gate");
});

test("care handoff round trip and invalid import", async ({ page }) => {
  await page.goto(base + "#carecircle");
  await page.fill("#carer", "Lee");
  await page.fill("#task", "Pick up <lunch>");
  await page.fill("#due", "2027-01-01T12:30");
  await page.click("#careForm button");
  await page.check("#agenda input");
  const pending = page.waitForEvent("download");
  await page.click("#savePlan");
  const file = await (await pending).path();
  await page.click("#agenda button");
  await page.setInputFiles("#loadPlan", file);
  await expect(page.locator("#agenda")).toContainText("Pick up <lunch>");
  await expect(page.locator("#agenda input")).toBeChecked();
  await page.setInputFiles("#loadPlan", {
    name: "bad.json",
    mimeType: "application/json",
    buffer: Buffer.from("[{}]"),
  });
  await expect(page.locator("#careError")).toBeVisible();
  await expect(page.locator("#agenda input")).toBeChecked();
});

test("check-in prepares drafts and a calendar alarm without sending anything", async ({
  page,
}) => {
  await page.goto(base + "#safereturn");
  const requests = [];
  page.on("request", (request) => requests.push(request.url()));
  await page.fill("#phone", "+1 202 555 0101");
  await page.fill("#destination", "Park & ride");
  await page.fill("#ifLate", "Call me");
  await page.fill("#returnTime", "2020-01-02T11:00");
  await page.click("#trip button");
  await expect(page.locator("#tripError")).toBeVisible();
  await page.fill("#returnTime", "2035-01-02T11:00");
  await page.click("#trip button");
  await expect(page.locator("#sendPlan")).toHaveAttribute(
    "href",
    /^sms:\+12025550101\?body=.*Park%20%26%20ride/,
  );
  const pending = page.waitForEvent("download");
  await page.click("#calendar");
  const calendar = await readFile(await (await pending).path(), "utf8");
  expect(calendar).toContain("BEGIN:VALARM");
  expect(calendar).not.toContain("5550101");
  await page.click("#finish");
  await expect(page.locator("#sendPlan")).not.toHaveAttribute("href", /.+/);
  expect(requests).toEqual([]);
});

test("directory search, provider directions and empty results", async ({
  page,
}) => {
  await page.goto(base + "#reliefmap");
  await page.context().grantPermissions(["geolocation"]);
  await page
    .context()
    .setGeolocation({ latitude: 45.582558, longitude: -122.686805 });
  await page.click("#nearby");
  await expect(page.locator("#places article").first()).toContainText(
    "Kenton Library",
  );
  await page.click("#nearby");
  await expect(page.locator("#locationNote")).toContainText("cleared");
  await page.selectOption("#service", "Food");
  await expect(page.locator("#places")).toContainText("Blanchet");
  await expect(page.getByRole("link", { name: "Directions" })).toHaveAttribute(
    "href",
    /310%20NW/,
  );
  await page.fill("#search", "99999");
  await expect(page.locator("#resultCount")).toContainText("No local matches");
});

test("check direct accessible service, reversal and same station", async ({
  page,
}) => {
  await page.clock.setFixedTime(new Date("2026-12-12T18:00:00Z"));
  await page.goto(base + "#accesspath");
  await expect(page.locator("#connections")).toContainText("Red Line");
  await page.click("#swap");
  await expect(page.locator("#connections")).toContainText("Board at Portland");
  await page.selectOption("#to", await page.inputValue("#from"));
  await expect(page.locator("#connections")).toContainText(
    "different stations",
  );
});

test("paperwork keeps notice text local and preserves unrecognized lines", async ({
  page,
}) => {
  await page.goto(base + "#paperwork");
  const requests = [];
  page.on("request", (request) => requests.push(request.url()));
  await page.fill(
    "#notice",
    "Submit by June 12. Bring proof of residency.\nOther <details>",
  );
  await page.click("#extract");
  await expect(page.locator("#items label")).toHaveCount(3);
  await expect(page.locator("#items")).toContainText("Confirm deadline");
  await expect(page.locator("#terms")).toContainText("where you live");
  await page.check("#items label:first-child input");
  await expect(page.locator("#paperStatus")).toContainText("2 remaining");
  await page.click("#clearNotice");
  await expect(page.locator("#items")).toBeEmpty();
  expect(requests).toEqual([]);
});
