import { test, expect } from "@playwright/test";
import { readFile } from "node:fs/promises";

const base = process.env.COMMUNITY_URL || "/tools/community/";
async function ready(page, slug) {
  await page.goto(base + "#" + slug);
  await expect(page.locator("#offlineState")).toContainText(
    "saved for offline",
    { timeout: 15000 },
  );
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
}

test("offline profile, multilingual cards and authenticated recovery", async ({
  page,
  context,
}) => {
  await ready(page, "lifeline");
  await context.setOffline(true);
  await page.reload();
  await expect(page.locator("#language option")).toHaveCount(21);
  await page.selectOption("#language", "العربية");
  await expect(page.locator("#phrase")).toHaveAttribute("lang", "ar");
  const requests = [];
  page.on("request", (request) => requests.push(request.url()));
  await page.getByText("Optional medical card").click();
  await page.fill("#allergies", "Test allergy");
  await page.fill("#evacuation", "West entrance");
  await page.getByText("Keep an encrypted emergency profile").click();
  const password = page.locator("#lifeline [type=password]");
  const load = page.locator("#lifeline [type=file]");
  await password.fill("an example for testing only");
  const pending = page.waitForEvent("download");
  await page.getByText("Save encrypted file").click();
  const path = await (await pending).path();
  expect((await readFile(path)).includes("Test allergy")).toBe(false);
  await page.fill("#allergies", "New value");
  await password.fill("incorrect passphrase");
  await load.setInputFiles(path);
  await expect(page.getByText(/Could not open the file/)).toBeVisible();
  await expect(page.locator("#allergies")).toHaveValue("New value");
  page.once("dialog", (d) => d.accept());
  await password.fill("an example for testing only");
  await load.setInputFiles(path);
  await expect(page.locator("#allergies")).toHaveValue("Test allergy");
  expect(requests).toEqual([]);
  const cacheText = await page.evaluate(async () => {
    const cache = await caches.open(
      (await caches.keys()).find((k) => k.startsWith("nymrel-community-")),
    );
    return (
      await Promise.all((await cache.matchAll()).map((res) => res.text()))
    ).join("");
  });
  expect(cacheText).not.toContain("Test allergy");
});

test("medication entries distinguish a future task from a recorded event", async ({
  page,
}) => {
  await page.goto(base + "#carecircle");
  await page.selectOption("#kind", "Medication log");
  await page.fill("#task", "Recorded test");
  await page.fill("#carer", "Lee");
  await page.fill("#due", "2035-05-01T10:00");
  await page.click("#careForm button");
  await expect(page.locator("#careError")).toBeVisible();
  await page.fill("#due", "2020-05-01T10:00");
  await page.click("#careForm button");
  await expect(page.locator("#agenda input")).toBeChecked();
  await expect(page.locator("#agenda input")).toBeDisabled();
});

test("shelter lookup requests no location and failures remove stale listings", async ({
  page,
}) => {
  await ready(page, "reliefmap");
  await page.fill("#postal", "97205");
  await expect(page.locator("#finder")).toHaveAttribute("href", /postal=97205/);
  let count = 0;
  await page.route("https://gis.fema.gov/**", async (route) => {
    expect(route.request().url()).not.toContain("97205");
    if (count++) return route.abort();
    await route.fulfill({
      headers: { "Access-Control-Allow-Origin": "*" },
      json: {
        features: [
          { attributes: { shelter_name: "Test open", shelter_status: "OPEN" } },
          {
            attributes: {
              shelter_name: "Test closed",
              shelter_status: "CLOSED",
            },
          },
        ],
      },
    });
  });
  await page.click("#shelters");
  await expect(page.locator("#national")).toHaveText("Test open");
  await page.focus("#national");
  await expect(page.locator("#national")).toBeFocused();
  await page.click("#shelters");
  await expect(page.locator("#freshness")).toContainText("Could not verify");
  await expect(page.locator("#national")).toBeEmpty();
  await expect(page.locator("#national")).not.toHaveAttribute("tabindex", "0");
});

test("text import stays local and keeps unfamiliar lines", async ({ page }) => {
  await ready(page, "paperwork");
  const requests = [];
  page.on("request", (req) => requests.push(req.url()));
  await page.setInputFiles("#documentFile", {
    name: "test.txt",
    mimeType: "text/plain",
    buffer: Buffer.from("Submit proof by May 1.\nAdditional info"),
  });
  await expect(page.locator("#items")).toContainText("Additional info");
  await expect(page.locator("#items")).toContainText("Confirm deadline");
  expect(requests).toEqual([]);
});

test("trusted contact receives generic calendar prompts only by file", async ({
  page,
}) => {
  await ready(page, "safereturn");
  await page.fill("#phone", "2025550101");
  await page.fill("#destination", "Private destination");
  await page.fill("#ifLate", "Phone my friend");
  await page.fill("#returnTime", "2035-05-01T10:00");
  await page.click("#trip button");
  await page.getByText("Trusted contact follow-up").click();
  const pending = page.waitForEvent("download");
  await page.click("#buddy");
  const file = await readFile(await (await pending).path(), "utf8");
  expect(file.match(/BEGIN:VEVENT/g)).toHaveLength(2);
  expect(file).not.toMatch(/Private destination|2025550101|Phone my friend/);
  await expect(page.locator("#notifyMe")).not.toBeChecked();
});

test("facility filter links directly to the operator", async ({ page }) => {
  await page.goto(base + "#accesspath");
  await page.selectOption("#amenity", "Entrance parking");
  await expect(page.locator("#venues article")).toHaveCount(1);
  await expect(page.locator("#venues a").first()).toHaveAttribute(
    "href",
    "https://www.oregonzoo.org/visit/accessibility",
  );
});
