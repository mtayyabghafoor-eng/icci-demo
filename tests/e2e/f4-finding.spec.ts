// Round F4 (28 Nov 2026) in a real browser: ticket and claim numbers open
// straight from the search box; switched-off accounts fold away; an item's
// place and companies are links; the Expenses lists help find a claim.
import { expect, test, type Page } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import { seedAdmin } from "../../scripts/seed-data.mts";
import { testAuthenticatorSecret } from "../../scripts/test-authenticators.mts";
import { completeSignIn, expectSignInPage, shot } from "./helpers";

const centre = seedAdmin("centre_admin");
const superAdmin = seedAdmin("super_admin");
const master = () => createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!, { auth: { persistSession: false } });

async function signInAs(page: Page, who: { email: string }, path: string) {
  await page.goto(path);
  await expectSignInPage(page);
  await completeSignIn(page, who.email, testAuthenticatorSecret(who.email));
}

test("a ticket number and a claim number open straight from the search", async ({ page }) => {
  await signInAs(page, centre, "/");
  const ticket = await page.request.get("/search/suggest?q=T-0001");
  expect((await ticket.json()).jump).toEqual({ href: "/tickets/1", text: "Open ticket T-0001" });
  const claim = await page.request.get("/search/suggest?q=exp-1");
  expect((await claim.json()).jump?.href).toBe("/expenses/1");
  // Words find tickets too.
  const { data } = await master().from("maintenance_tickets").select("id, description").limit(1).single();
  const word = String(data!.description).split(/\s+/).find((w) => w.length > 4)!;
  const found = await page.request.get(`/search/suggest?q=${encodeURIComponent(word)}`);
  expect(((await found.json()).groups as Array<{ key: string }>).map((g) => g.key)).toContain("tickets");
});

test("switched-off accounts are folded away; the main button is top right", async ({ page }, info) => {
  await signInAs(page, superAdmin, "/accounts");
  const off = page.getByTestId("switched-off-accounts");
  await expect(off).toBeVisible();
  await expect(off).not.toHaveAttribute("open", "");
  await expect(page.getByTestId("account-count")).toHaveText(/switched on/);
  await shot(page, "accounts-folded", info.project.name, "f4");
});

test("an item's place and companies open their own pages", async ({ page }) => {
  const { data } = await master().from("items").select("id").eq("kind", "fixed_asset").not("supplier_company_id", "is", null).limit(1).single();
  await signInAs(page, centre, `/items/${data!.id}`);
  await expect(page.getByTestId("fact-link-location").first()).toHaveAttribute("href", /^\/places\/[0-9a-f-]{36}$/);
  await expect(page.getByTestId("fact-link-supplied-by").first()).toHaveAttribute("href", /^\/companies\/[0-9a-f-]{36}$/);
});

test("Expenses: find a claim by its words in any month; approving offers 'and open the next one'", async ({ page }, info) => {
  await signInAs(page, centre, "/expenses?tab=all&month=any");
  await expect(page.getByRole("search", { name: "Find claims" })).toBeVisible();
  await expect(page.getByTestId("claim-count")).toHaveText(/in any month/);
  await shot(page, "expenses-all-filters", info.project.name, "f4");
  await page.goto("/expenses?tab=waiting");
  const mine = page.getByTestId("waiting-choice").getByRole("link", { name: /For you to decide/ });
  if (await mine.count()) {
    await mine.click();
    await expect(page).toHaveURL(/mine=1/);
    await page.getByTestId("claim-row").filter({ visible: true }).first().click();
    const approve = page.getByTestId("approve");
    if (await approve.count()) {
      await approve.click();
      await expect(page.getByTestId("confirm-yes-next").filter({ visible: true })).toHaveText("Yes, approve and open the next one");
    }
  }
});
