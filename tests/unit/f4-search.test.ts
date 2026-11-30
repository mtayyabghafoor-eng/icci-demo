// Round F4 (28 Nov 2026): a ticket or claim number opens straight away, only
// for a role whose menu has tickets or expenses; Finance searches claims only.
import { describe, expect, it } from "vitest";
import { maySearch, searchKindsFor } from "@/lib/search/everything";
import { codeJumpFor, jumpFor, jumpRightsFor } from "@/lib/search/jump";

describe("ticket and claim numbers", () => {
  const both = { tickets: true, claims: true };
  it("open the ticket or the claim", () => {
    expect(codeJumpFor("T-0086", both)).toEqual({ href: "/tickets/86", text: "Open ticket T-0086" });
    expect(codeJumpFor("t86", both)?.href).toBe("/tickets/86");
    expect(codeJumpFor("EXP-0148", both)).toEqual({ href: "/expenses/148", text: "Open claim EXP-0148" });
    expect(codeJumpFor(" exp-7 ", both)?.href).toBe("/expenses/7");
  });
  it("never take a plain number (it may be a label) or other words", () => {
    expect(codeJumpFor("86", both)).toBeNull();
    expect(codeJumpFor("TEXT", both)).toBeNull();
    expect(codeJumpFor("FU-2026-0001", both)).toBeNull();
  });
  it("only for a role that may open them", () => {
    expect(codeJumpFor("T-0086", { tickets: false, claims: true })).toBeNull();
    expect(codeJumpFor("EXP-0148", { tickets: true, claims: false })).toBeNull();
  });
});

describe("G3: Finance's box asks for a claim number", () => {
  it("a plain number is a claim for Finance, a label for everyone who opens labels", () => {
    const finance = jumpRightsFor("finance");
    expect(finance).toEqual({ labels: false, places: false });
    expect(jumpFor("148", finance)).toBeNull();
    expect(jumpFor("PL-0007", finance)).toBeNull();
    expect(codeJumpFor("148", { tickets: false, claims: true, labels: finance.labels })).toEqual({ href: "/expenses/148", text: "Open claim EXP-0148" });
    const centre = jumpRightsFor("centre_admin");
    expect(centre.labels).toBe(true);
    expect(jumpFor("148", centre)?.href).toMatch(/^\/l\/ICCI-000148$/);
    expect(codeJumpFor("148", { tickets: true, claims: true, labels: true })).toBeNull();
    // Review fix: never a claim number 0.
    expect(codeJumpFor("000", { tickets: false, claims: true, labels: false })).toBeNull();
  });
});

describe("who searches what", () => {
  it("Finance: expense claims only", () => {
    expect(maySearch("finance")).toBe(true);
    expect(searchKindsFor("finance")).toEqual(["claims"]);
  });
  it("the Library Operator: books only; never the service registers for anyone", () => {
    expect(searchKindsFor("library_operator")).toEqual(["books"]);
    for (const role of ["super_admin", "centre_admin", "finance", "library_operator"]) {
      expect(searchKindsFor(role).join(" ")).not.toMatch(/funeral|shahada|nikah|register/);
    }
  });
});
