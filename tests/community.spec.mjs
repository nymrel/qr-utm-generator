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

async function downloadText(page, selector) {
  const pending = page.waitForEvent("download");
  await page.click(selector);
  return readFile(await (await pending).path(), "utf8");
}

test("bilingual phrase sheet follows the language and prints with the plan", async ({
  page,
}) => {
  await page.goto(base + "#lifeline");
  await page.check("#allPhrases");
  await page.selectOption("#language", "Español");
  await page.fill("#near", "West gate");
  const text = await downloadText(
    page,
    "#lifeline .output .row button:first-child",
  );
  expect(text).toContain("Necesito ayuda");
  expect(text).toContain("I need an interpreter.");
  await page.emulateMedia({ media: "print" });
  await expect(page.locator("#phraseSheet .entry")).toHaveCount(5);
  await expect(page.locator("#phraseSheet")).toBeVisible();
  await expect(page.locator("#plan")).toContainText("West gate");
});

test("calendar files exclude sensitive details and completed tasks", async ({
  page,
}) => {
  await page.goto(base + "#carecircle");
  await page.fill("#carer", "Lee");
  await page.fill("#task", "Private task");
  await page.fill("#due", "2035-01-01T13:00");
  await page.click("#careForm button");
  const care = await downloadText(page, "#agenda button:text('Save reminder')");
  expect(care).toContain("TRIGGER:-PT15M");
  expect(care).not.toMatch(/Lee|Private task/);
  await page.check("#agenda input");
  await expect(
    page.locator("#agenda button:text('Save reminder')"),
  ).toHaveCount(0);
  await page.goto(base + "#paperwork");
  await page.fill("#notice", "Send private records by May 1.");
  await page.click("#extract");
  const date = page.locator("#items input[type=datetime-local]");
  const save = page.locator("#items button");
  await expect(save).toBeDisabled();
  await date.fill("2035-04-25T12:30");
  const deadline = await downloadText(page, "#items button");
  expect(deadline).toContain("Review paperwork deadline");
  expect(deadline).not.toContain("private records");
  await page.check("#items input[type=checkbox]");
  await expect(save).toBeDisabled();
});

test("check-in extensions require confirmation and clear old drafts", async ({
  page,
}) => {
  await page.goto(base + "#safereturn");
  await page.fill("#phone", "2025550101");
  await page.fill("#destination", "Trail");
  await page.fill("#ifLate", "Call");
  await page.fill("#returnTime", "2035-05-01T10:00");
  await page.click("#trip button");
  expect(await downloadText(page, "#calendar")).toContain("TRIGGER:-PT10M");
  await page.click("#delay");
  await expect(page.locator("#sendDelay")).toHaveAttribute(
    "href",
    /^sms:2025550101/,
  );
  await expect(page.locator("#returnTime")).toHaveValue("2035-05-01T10:00");
  await page.click("#accepted");
  await expect(page.locator("#returnTime")).toHaveValue("2035-05-01T10:30");
  await expect(page.locator("#sendDelay")).not.toHaveAttribute("href", /.+/);
});

test("resource list survives searches and only exports selected listings", async ({
  page,
}) => {
  await page.goto(base + "#reliefmap");
  await page.selectOption("#service", "Food");
  await page.click("#places button");
  await page.selectOption("#service", "Cool spaces");
  const text = await downloadText(page, "#saveList");
  expect(text).toContain("Blanchet House");
  expect(text).not.toContain("Library");
  await page.emulateMedia({ media: "print" });
  await expect(page.locator("#places")).toBeHidden();
  await expect(page.locator("#shortlist")).toBeVisible();
  await page.emulateMedia({ media: "screen" });
  await page.click("#shortlist article button");
  await expect(page.locator("#shortlist")).toBeHidden();
});

test("print keeps platform details and a shared stop for transfers", async ({
  page,
}) => {
  await page.clock.setFixedTime(new Date("2026-12-12T18:00:00Z"));
  await page.goto(base + "#accesspath");
  await page.emulateMedia({ media: "print" });
  await expect(page.locator("#connections")).toBeVisible();
  await page.emulateMedia({ media: "screen" });
  await page.click("#swap");
  await page.selectOption("#to", "Hillsboro Airport/Fairgrounds MAX Stn");
  await page.emulateMedia({ media: "print" });
  await expect(page.locator("#connections")).toContainText("Change trains at");
  await expect(page.locator("#connections")).toContainText("Red to Blue");
});
