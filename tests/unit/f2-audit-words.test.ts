// Round F2 (28 Nov 2026): the audit log speaks plain words. Every table the
// log records has a name and an area, field names read as labels, and the
// service registers never show a person's details there.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { changeLines, valueWords, type LogEntry } from "@/lib/audit/names";
import { AREAS, fieldLabel, headline, THING } from "@/lib/audit/words";

function auditedTables(): string[] {
  const dir = join(process.cwd(), "supabase", "migrations");
  const found = new Set<string>();
  for (const f of readdirSync(dir)) {
    for (const m of readFileSync(join(dir, f), "utf8").matchAll(/add_standard_safeguards\('([a-z_]+)'/g)) found.add(m[1]);
  }
  return [...found].sort();
}

describe("every audited table", () => {
  const tables = auditedTables();
  it("is found in the migrations", () => {
    expect(tables.length).toBeGreaterThan(50);
  });
  it("has a plain name", () => {
    expect(tables.filter((t) => !THING[t])).toEqual([]);
  });
  it("belongs to exactly one area of the Area drop-down", () => {
    for (const t of tables) expect(AREAS.filter((a) => a.tables.includes(t)).length, t).toBe(1);
  });
});

describe("plain words", () => {
  it("names the change", () => {
    expect(headline("rota_assignments", "insert")).toBe("Rota assignment added");
    expect(headline("app_users", "update")).toBe("Sign-in account changed");
  });

  it("turns field names into labels", () => {
    expect(fieldLabel("person_id")).toBe("Person");
    expect(fieldLabel("expected_location_id")).toBe("Expected location");
    expect(fieldLabel("supplier_company_id")).toBe("Supplier company");
    expect(fieldLabel("amount_cents")).toBe("Amount");
    expect(fieldLabel("temporary_password_until")).toBe("Temporary password works until");
  });

  it("shows names, euro, dates and Yes or No instead of codes", () => {
    const names = new Map([["people:00000000-0000-4000-8000-000000000001", "Test Bilal Example"]]);
    expect(valueWords("rota_assignments", "person_id", "00000000-0000-4000-8000-000000000001", names)).toBe("Test Bilal Example");
    expect(valueWords("rota_assignments", "person_id", "00000000-0000-4000-8000-000000000009", names)).toBe("a record no longer shown");
    expect(valueWords("expense_claims", "amount_cents", 4500, names)).toBe("€45.00");
    expect(valueWords("vehicles", "nct_needed", true, names)).toBe("Yes");
    expect(valueWords("items", "purchase_date", "2026-03-04", names)).toMatch(/4 Mar 2026/);
  });

  it("never shows what a service register entry says", () => {
    const e: LogEntry = {
      id: 1,
      table_name: "shahada_entries",
      record_id: "5",
      action: "insert",
      changed_by: null,
      changed_by_name: null,
      changed_at: "2026-11-28T10:00:00Z",
      old_values: null,
      new_values: { number: "SH-2026-0001", person_name: "Test Person Example", witness_1: "Test Witness" },
    };
    expect(changeLines(e, new Map())).toEqual([]);
  });
});
