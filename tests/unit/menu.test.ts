import { describe, expect, it } from "vitest";
import { idleMsLeft, IDLE_LIMIT_MS } from "@/lib/auth/rules";
import { activeLink, bottomBarFor, foldsMenu, groupFor, MENU, mayScan, menuFor, whereAmI } from "@/lib/ui/menu";

const labels = (role: string) => menuFor(role).flatMap((g) => g.links.map((l) => l.label));

describe("menuFor: each role sees only what it can use", () => {
  it("Super Admin and Centre Admin see every current link except the Library Operator's own desk links", () => {
    const deskOnly = ["Catalogue", "Add a book", "Lend", "Return", "Borrowers", "On loan", "Overdue", "Most borrowed", "Lost and withdrawn"];
    const all = MENU.flatMap((g) => g.links.map((l) => l.label)).filter((l) => !deskOnly.includes(l));
    expect(labels("super_admin")).toEqual(all);
    // P5.1: only Super Admin and Finance keep the expense lists and amounts.
    // Round C5: Accounts and the Audit log are for Super Admins only.
    // Phase 6: the service registers are for Super Admins only.
    expect(labels("centre_admin")).toEqual(all.filter((l) => !["Expense settings", "Sign-in accounts", "Audit log", "Funerals", "Shahada", "Nikah"].includes(l)));
    expect(menuFor("super_admin").at(-1)).toMatchObject({ title: "Administration" });
    expect(menuFor("super_admin").at(-2)).toMatchObject({ title: "Service registers" });
    expect(menuFor("centre_admin").map((g) => g.title)).not.toContain("Administration");
    expect(menuFor("centre_admin").map((g) => g.title)).not.toContain("Service registers");
  });
  it("Finance sees Home, the Board report, the asset register and the Expenses group (P5.1, P5.2); the Library Operator also sees the library (P4.2)", () => {
    expect(labels("finance")).toEqual(["Home", "Board report", "Asset register", "Claims", "New claim", "Monthly export", "Expense settings"]);
    expect(menuFor("finance").map((g) => g.title)).toEqual(["Overview", "Assets", "Expenses"]);
    expect(labels("library_operator")).toEqual(["Home", "Catalogue", "Add a book", "Lend", "Return", "Borrowers", "On loan", "Overdue", "Most borrowed", "Lost and withdrawn"]);
  });
  it("P1.16: Places sits next to Register an item; Disposals waiting is under Assets", () => {
    const items = MENU.find((g) => g.title === "Items and stock")!.links.map((l) => l.label);
    expect(items.indexOf("Places")).toBe(items.indexOf("Register an item") + 1);
    // P1.17: Categories comes straight after Places.
    expect(items.indexOf("Categories")).toBe(items.indexOf("Places") + 1);
    expect(MENU.find((g) => g.title === "Assets")!.links.map((l) => l.label)).toContain("Disposals to approve");
  });
  it("an unknown role sees nothing", () => {
    expect(menuFor("someone_else")).toEqual([]);
  });
});

describe("activeLink: which link is marked as the current page", () => {
  const current = (path: string) => activeLink(path)?.link.label ?? null;
  it.each([
    ["/", "Home"],
    ["/items", "Items"],
    ["/items/12", "Items"],
    ["/items/12/asset/move", "Items"],
    ["/items/new", "Register an item"],
    ["/l/ICCI-000123", "Items"],
    ["/labels/unknown", "Items"],
    ["/scan", "Items"],
    ["/stock", "Stock"],
    ["/stock/count", "Stock"],
    ["/stocktake/4/scan", "Stocktake"],
    ["/labels", "Print labels"],
    ["/labels/sheet/2", "Print labels"],
    ["/places", "Places"],
    ["/places/abc/labels", "Places"],
    ["/p/PL-0007", "Places"],
    ["/assets", "Missing and damaged"],
    // P1.16: Disposals waiting has its own link, so the menu marks the right one.
    ["/assets/approvals", "Disposals to approve"],
    ["/places/abc/register", "Places"],
    // P1.17: the category list and its pages.
    ["/categories", "Categories"],
    ["/categories/new", "Categories"],
    ["/categories/abc", "Categories"],
    ["/categories/abc/edit", "Categories"],
    ["/categories/call-sheet", "Categories"],
    // P1.19
    ["/companies", "Companies"],
    ["/companies/abc", "Companies"],
    ["/models", "Companies"],
    ["/models/abc/edit", "Companies"],
    ["/assets/not-seen", "Assets to check"],
    // P1.18
    ["/assets/overview", "Assets overview"],
    ["/assets/register", "Asset register"],
    ["/people", "Directory"],
    ["/people/7/vetting", "Directory"],
    ["/people/vetting", "Garda vetting"],
    ["/people/training", "Training"],
    ["/people/training/types", "Training"],
    ["/rota", "Weekly rota"],
    ["/rota/slot/12", "Weekly rota"],
    ["/rota/add", "Weekly rota"],
    ["/rota/prayer-times", "Prayer times"],
    ["/rota/slot-types", "Slot types"],
    ["/rota/templates", "Rota templates"],
    ["/rota/templates/abc", "Rota templates"],
    ["/rota/use-template", "Weekly rota"],
    ["/tickets", "Tickets"],
    ["/tickets/42", "Tickets"],
    ["/tickets/csv", "Tickets"],
    ["/tickets/new", "Report a problem"],
    ["/policies", "Policies"],
    ["/policies/new", "Policies"],
    ["/policies/abc/versions/def", "Policies"],
    ["/policies/abc/sign-off", "Policies"],
    ["/policies/grid", "Sign-off grid"],
    ["/policies/grid/print", "Sign-off grid"],
    ["/vehicles", "Vehicles"],
    ["/vehicles/new", "Vehicles"],
    ["/vehicles/abc/renewal", "Vehicles"],
    ["/renewals", "Renewals"],
    ["/renewals/new", "Renewals"],
    ["/renewals/abc/renewed", "Renewals"],
  ])("%s is %s", (path, label) => {
    expect(current(path)).toBe(label);
  });
  it("does not confuse look-alike addresses", () => {
    expect(current("/stockroom")).toBeNull();
    expect(current("/style")).toBeNull();
  });
});

describe("whereAmI: the top bar", () => {
  it("names the group and the page", () => {
    expect(whereAmI("/stock/count")).toEqual({ group: "Items and stock", page: "Stock" });
    expect(whereAmI("/")).toEqual({ page: "Home" });
    expect(whereAmI("/scan")).toEqual({ page: "Open a label" });
    expect(whereAmI("/people/7")).toEqual({ group: "Staff and volunteers", page: "Directory" });
    expect(whereAmI("/people/vetting")).toEqual({ group: "Staff and volunteers", page: "Garda vetting" });
    expect(whereAmI("/nowhere")).toBeNull();
  });
});

describe("bottomBarFor: the phone bottom bar", () => {
  it("gives admins Home, Items, a raised Scan and People", () => {
    const bar = bottomBarFor("centre_admin");
    expect(bar.map((b) => b.label)).toEqual(["Home", "Items", "Scan", "People"]);
    expect(bar.find((b) => b.label === "Scan")?.raised).toBe(true);
  });
  it("gives Finance Home, Expenses, a raised New claim and To repay (P5.2)", () => {
    const bar = bottomBarFor("finance");
    expect(bar.map((b) => b.label)).toEqual(["Home", "Expenses", "New claim", "To repay"]);
    expect(bar.find((b) => b.raised)?.href).toBe("/expenses/new");
  });
  it("gives the Library Operator Home, Library and a raised Scan (slice P4.2)", () => {
    const bar = bottomBarFor("library_operator");
    expect(bar.map((b) => b.label)).toEqual(["Home", "Library", "Scan"]);
    expect(bar.find((b) => b.label === "Scan")?.raised).toBe(true);
  });
});

describe("the Library menu (slice P4.2)", () => {
  it("the Library Operator sees Home and the Library group only", () => {
    expect(menuFor("library_operator").map((g) => [g.title, g.links.map((l) => l.label)])).toEqual([
      ["Overview", ["Home"]],
      ["Library", ["Catalogue", "Add a book", "Lend", "Return", "Borrowers", "On loan", "Overdue", "Most borrowed", "Lost and withdrawn"]],
    ]);
  });
  it("UI-9: admins see two calm Library links; the desk pages sit in a tab bar", () => {
    for (const role of ["centre_admin", "super_admin"]) {
      expect(menuFor(role).find((g) => g.title === "Library")!.links.map((l) => [l.label, l.href])).toEqual([
        ["Library overview", "/library/overview"],
        ["Library desk", "/library"],
      ]);
    }
  });
  it("UI-9: the right Library link lights up for each role", () => {
    expect(activeLink("/library", "centre_admin")?.link.label).toBe("Library desk");
    expect(activeLink("/library/on-loan", "centre_admin")?.link.label).toBe("Library desk");
    expect(activeLink("/library/copies/abc/lend", "super_admin")?.link.label).toBe("Library desk");
    expect(activeLink("/library/overview", "centre_admin")?.link.label).toBe("Library overview");
    expect(activeLink("/library", "library_operator")?.link.label).toBe("Catalogue");
    expect(activeLink("/library/on-loan", "library_operator")?.link.label).toBe("On loan");
    expect(activeLink("/library/overview", "library_operator")?.link.label).toBe("Catalogue");
    expect(activeLink("/stock", "finance")).toBeNull();
  });
  it("admins see the Library group too; Finance does not", () => {
    expect(menuFor("centre_admin").some((g) => g.title === "Library")).toBe(true);
    expect(menuFor("super_admin").some((g) => g.title === "Library")).toBe(true);
    expect(menuFor("finance").some((g) => g.title === "Library")).toBe(false);
  });
  it("who may use the Scan button", () => {
    expect(mayScan("centre_admin")).toBe(true);
    expect(mayScan("library_operator")).toBe(true);
    expect(mayScan("finance")).toBe(false);
  });
  it("names the library pages in the top bar", () => {
    expect(whereAmI("/library")).toEqual({ group: "Library", page: "Catalogue" });
    expect(whereAmI("/library/new")).toEqual({ group: "Library", page: "Add a book" });
    expect(whereAmI("/library/books/123")).toEqual({ group: "Library", page: "Catalogue" });
    // Slice P4.4.
    expect(whereAmI("/library/lend")).toEqual({ group: "Library", page: "Lend" });
    expect(whereAmI("/library/return")).toEqual({ group: "Library", page: "Return" });
    expect(whereAmI("/library/borrowers/abc")).toEqual({ group: "Library", page: "Borrowers" });
    expect(whereAmI("/library/on-loan")).toEqual({ group: "Library", page: "On loan" });
    expect(whereAmI("/library/overdue")).toEqual({ group: "Library", page: "Overdue" });
    expect(whereAmI("/library/most-borrowed")).toEqual({ group: "Library", page: "Most borrowed" });
    expect(whereAmI("/library/lost")).toEqual({ group: "Library", page: "Lost and withdrawn" });
    expect(whereAmI("/library/copies/abc/lend")).toEqual({ group: "Library", page: "Catalogue" });
  });
});

describe("UI-9: folding menu groups", () => {
  it("folds only for long menus: more than two groups and more than ten links", () => {
    expect(foldsMenu("centre_admin")).toBe(true);
    expect(foldsMenu("super_admin")).toBe(true);
    expect(foldsMenu("library_operator")).toBe(false);
    expect(foldsMenu("finance")).toBe(false);
  });
  it("opens the group of the current page", () => {
    expect(groupFor("/stock/count", "centre_admin")).toBe("Items and stock");
    expect(groupFor("/people/vetting", "centre_admin")).toBe("Staff and volunteers");
    expect(groupFor("/library/on-loan", "centre_admin")).toBe("Library");
    expect(groupFor("/", "centre_admin")).toBe("Overview");
    expect(groupFor("/nowhere", "centre_admin")).toBeNull();
  });
});

describe("idleMsLeft: the sign-out warning", () => {
  const now = 1_800_000_000_000;
  it("counts down from 15 minutes", () => {
    expect(idleMsLeft(String(now), now)).toBe(IDLE_LIMIT_MS);
    expect(idleMsLeft(String(now - 14 * 60_000), now)).toBe(60_000);
  });
  it("is 0 when due, missing or nonsense", () => {
    expect(idleMsLeft(String(now - IDLE_LIMIT_MS), now)).toBe(0);
    expect(idleMsLeft(undefined, now)).toBe(0);
    expect(idleMsLeft("abc", now)).toBe(0);
  });
});
