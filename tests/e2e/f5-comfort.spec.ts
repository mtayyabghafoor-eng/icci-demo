// Round F5 (28 Nov 2026) in a real browser: the phone rota one day at a
// time; the weekly count under shelf headings; a banner while a scan mode is
// on, with Stop; "Show" beside the password; the book reader's full screen
// where the browser has none (iPhones).
import { expect, test, type Page } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import { seedAdmin } from "../../scripts/seed-data.mts";
import { testAuthenticatorSecret } from "../../scripts/test-authenticators.mts";
import { completeSignIn, expectSignInPage, shot } from "./helpers";

const centre = seedAdmin("centre_admin");
const master = () => createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!, { auth: { persistSession: false } });

async function signInAs(page: Page, path: string) {
  await page.goto(path);
  await expectSignInPage(page);
  await completeSignIn(page, centre.email, testAuthenticatorSecret(centre.email));
}

test("on a phone this week's rota opens on today, with 'Show all 7 days'", async ({ page }, info) => {
  test.skip(info.project.name !== "phone", "Phone only: the PC shows the whole week as a grid.");
  await signInAs(page, "/rota");
  const list = page.getByTestId("week-list");
  await expect(list.locator(":scope > *")).toHaveCount(1);
  await expect(list).toContainText("Today");
  await shot(page, "rota-one-day", info.project.name, "f5");
  await page.getByTestId("all-days").click();
  await expect(list.locator(":scope > *")).toHaveCount(7);
});

test("the weekly count is grouped under each shelf's name", async ({ page }) => {
  await signInAs(page, "/stock/count");
  await page.getByTestId("count-rooms").getByRole("link", { name: /^Test Store Room B1-1(?!d)/ }).click();
  await expect(page).toHaveURL(/room=/);
  const shelves = page.getByTestId("count-shelf");
  await expect(shelves.first()).toBeVisible();
  expect(await shelves.count()).toBeGreaterThan(1);
  await expect(shelves.first().getByRole("heading", { level: 2 })).toBeVisible();
});

test("a banner shows while this browser registers labels into a room, and Stop ends it", async ({ page, context, baseURL }, info) => {
  const { data: room } = await master().from("locations").select("id").eq("name", "Test Room A1").single();
  await signInAs(page, "/");
  await context.addCookies([{ name: "icci_room_register", value: room!.id, domain: new URL(baseURL!).hostname, path: "/" }]);
  await page.goto("/items");
  const banner = page.getByTestId("scan-mode-banner");
  await expect(banner).toContainText("Test Room A1");
  await shot(page, "scan-mode-banner", info.project.name, "f5");
  await banner.getByRole("button", { name: "Stop" }).click();
  await expect(page.getByTestId("scan-mode-banner")).toHaveCount(0);
  expect((await context.cookies()).map((c) => c.name)).not.toContain("icci_room_register");
  // G5: Stop keeps you on the page you were on (nothing half typed is lost).
  await expect(page).toHaveURL(/\/items$/);
});

test("'Show' beside the password shows what was typed", async ({ page }) => {
  await page.goto("/sign-in");
  const box = page.getByLabel("Password");
  await box.fill("made-up-password");
  await expect(box).toHaveAttribute("type", "password");
  await page.getByRole("button", { name: "Show" }).click();
  await expect(box).toHaveAttribute("type", "text");
  await page.getByRole("button", { name: "Hide" }).click();
  await expect(box).toHaveAttribute("type", "password");
});

test("full screen still works where the browser has none (an iPhone): the book fills the window", async ({ page }) => {
  await signInAs(page, "/policies");
  await page.getByRole("link", { name: "Test policy: Safeguarding children" }).first().click();
  await page.getByRole("link", { name: "Read as a book" }).first().click();
  await expect(page.getByTestId("flip-book").getByRole("img", { name: /Page 1 of/ })).toBeVisible();
  // Like Safari on an iPhone: no full screen for part of a page.
  await page.evaluate(() => {
    (Element.prototype as unknown as { requestFullscreen: unknown }).requestFullscreen = undefined;
  });
  await page.getByRole("button", { name: "Full screen" }).click();
  await expect(page.getByRole("button", { name: "Leave full screen" })).toBeVisible();
  const box = (await page.getByTestId("flip-book").boundingBox())!;
  const view = page.viewportSize()!;
  expect(box.width).toBeGreaterThan(view.width * 0.95);
  await page.getByRole("button", { name: "Leave full screen" }).click();
  await expect(page.getByRole("button", { name: "Full screen" })).toBeVisible();
});
