// Round F1 (28 Nov 2026) in a real browser: the uptime watcher's address
// answers without a sign-in and says nothing but "ok"; signing out forgets
// the stocktake scanning mode on a shared phone.
import { expect, test } from "@playwright/test";
import { seedAdmin } from "../../scripts/seed-data.mts";
import { testAuthenticatorSecret } from "../../scripts/test-authenticators.mts";
import { completeSignIn, expectSignInPage, signOutHere } from "./helpers";

const centre = seedAdmin("centre_admin");

test("the health check answers ok without a sign-in, and nothing more", async ({ request }) => {
  const r = await request.get("/api/health", { maxRedirects: 0 });
  expect(r.status()).toBe(200);
  expect(await r.json()).toEqual({ ok: true });
  expect(r.headers()["cache-control"] ?? "").toContain("no-store");
  // Nothing under it is open.
  const under = await request.get("/api/health/more", { maxRedirects: 0 });
  expect([302, 303, 307, 404]).toContain(under.status());
});

test("signing out forgets the stocktake scanning mode", async ({ page, context, baseURL }) => {
  await page.goto("/");
  await expectSignInPage(page);
  await completeSignIn(page, centre.email, testAuthenticatorSecret(centre.email));
  await expect(page.getByTestId("greeting")).toBeVisible();
  const host = new URL(baseURL!).hostname;
  await context.addCookies([{ name: "icci_stocktake", value: "1", domain: host, path: "/" }]);
  await signOutHere(page);
  await expectSignInPage(page);
  const names = (await context.cookies()).map((c) => c.name);
  expect(names).not.toContain("icci_stocktake");
});

test("a name searched in a service register never goes into the web address", async ({ page }) => {
  const superAdmin = seedAdmin("super_admin");
  await page.goto("/registers/funerals");
  await expectSignInPage(page);
  await completeSignIn(page, superAdmin.email, testAuthenticatorSecret(superAdmin.email));
  const box = page.getByLabel("Name or number");
  await box.fill("Test Deceased Example 1");
  await box.press("Enter");
  await expect(page.getByTestId("register-row").filter({ visible: true }).first()).toContainText("Test Deceased Example 1");
  expect(page.url()).not.toMatch(/Deceased|Example|q=/);
  expect(await page.evaluate(() => JSON.stringify({ ...window.sessionStorage }))).not.toContain("Deceased");
  // Clear filters forgets the words.
  await page.getByRole("button", { name: "Clear filters" }).click();
  await expect(page.getByLabel("Name or number")).toHaveValue("");
});
