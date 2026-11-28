// Round F0 (28 Nov 2026) in a real browser: a form keeps what was typed when
// the server says no; a second receipt photo does not break the first; the
// keypad's Next moves down the weekly count; the search page keeps its words
// in the right colour; Tickets on a phone show no filter that was never chosen.
import { expect, test, type Page } from "@playwright/test";
import { seedAdmin } from "../../scripts/seed-data.mts";
import { testAuthenticatorSecret } from "../../scripts/test-authenticators.mts";
import { completeSignIn, expectSignInPage, shot } from "./helpers";

const centre = seedAdmin("centre_admin");
const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==", "base64");

async function signInAs(page: Page, path: string) {
  await page.goto(path);
  await expectSignInPage(page);
  await completeSignIn(page, centre.email, testAuthenticatorSecret(centre.email));
}

test("a form keeps what was typed when the server says no", async ({ page }, info) => {
  await signInAs(page, "/renewals/new");
  const title = `Test F0 kept ${Date.now()}`;
  await page.getByLabel("What needs renewing").fill(title);
  await page.getByLabel("Due date").fill("2027-03-01");
  await page.getByLabel("Notes").fill("Typed before the mistake");
  // Leave the category out on purpose, past the browser's own check, so the server answers.
  await page.locator('select[name="category"]').evaluate((s) => s.removeAttribute("required"));
  await page.getByRole("button", { name: /Save|Add/ }).first().click();
  await expect(page.getByRole("alert").first()).toBeVisible();
  await expect(page.getByLabel("What needs renewing")).toHaveValue(title);
  await expect(page.getByLabel("Notes")).toHaveValue("Typed before the mistake");
  await shot(page, "form-kept-after-error", info.project.name, "f0");
});

test("a second receipt photo does not break the first one's preview", async ({ page }) => {
  await signInAs(page, "/expenses/new");
  const choose = page.getByTestId("receipt-choose");
  await choose.setInputFiles({ name: "one.png", mimeType: "image/png", buffer: PNG });
  await expect(page.getByTestId("receipt-picked").locator("img")).toHaveCount(1);
  await choose.setInputFiles({ name: "two.png", mimeType: "image/png", buffer: PNG });
  const pictures = page.getByTestId("receipt-picked").locator("img");
  await expect(pictures).toHaveCount(2);
  await page.waitForTimeout(300);
  for (const img of await pictures.all()) {
    expect(await img.evaluate((i: HTMLImageElement) => i.complete && i.naturalWidth > 0)).toBe(true);
  }
  // Removing the first keeps the second.
  await page.getByRole("button", { name: "Remove receipt file 1" }).click();
  await expect(pictures).toHaveCount(1);
  expect(await pictures.first().evaluate((i: HTMLImageElement) => i.naturalWidth > 0)).toBe(true);
});

test("the keypad's Next moves to the next shelf instead of saving", async ({ page }) => {
  await signInAs(page, "/stock/count");
  await page.getByTestId("count-rooms").getByRole("link", { name: /^Test Store Room B1-1(?!d)/ }).click();
  await expect(page).toHaveURL(/\/stock\/count\?room=/);
  const url = page.url();
  const boxes = page.locator('input[name^="qty:"]');
  await boxes.nth(0).fill("3");
  await boxes.nth(0).press("Enter");
  await expect(boxes.nth(1)).toBeFocused();
  expect(page.url()).toBe(url);
  await expect(page.getByTestId("count-progress")).toHaveText(/^1 of \d+ counted$/);
});

test("the search page keeps the words, and results read as text, not links", async ({ page }, info) => {
  test.skip(info.project.name === "phone", "The colour is the same on a phone; one check is enough.");
  await signInAs(page, "/search?q=safeguard");
  const big = page.locator('[data-testid="search-box-big"]:visible');
  await expect(big).toHaveValue("safeguard");
  await big.fill("safeguarding");
  const option = page.getByRole("listbox", { name: "Results" }).first().getByRole("option", { name: /Safeguarding children, Policies/ }).first();
  await expect(option).toBeVisible();
  const colour = await option.locator("span").first().evaluate((e) => getComputedStyle(e).color);
  expect(colour).toBe("rgb(31, 42, 39)"); // ink, not link green
});

test("on a phone, Tickets show no filter that was never chosen", async ({ page }, info) => {
  test.skip(info.project.name !== "phone", "Phone only: the folded filters.");
  await signInAs(page, "/tickets");
  await expect(page.getByRole("button", { name: /^More filters/ })).toHaveText("More filters");
  await expect(page.getByTestId("filter-pills")).toHaveCount(0);
});
