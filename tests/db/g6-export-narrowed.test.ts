// G6 (30 Nov 2026): the monthly export now reads only what its month needs.
// This proves it builds exactly the same file as reading every year's rows,
// for this month and the one before (which hold this test run's claims,
// corrections and repayments).
import { describe, expect, it } from "vitest";
import { loadExpenseNames, paidToText } from "@/app/(app)/expenses/data";
import { loadMonthExport } from "@/app/(app)/expenses/export/data";
import type { EntryRow } from "@/lib/expenses/claims";
import { buildMonthExport, type RepaymentLink, type RepaymentRow } from "@/lib/expenses/export";
import { allRows } from "@/lib/supabase/all-rows";
import { todayInDublin } from "@/lib/vetting/rules";
import { asRole } from "./clients";

const thisMonth = () => todayInDublin().slice(0, 7);
const lastMonth = () => {
  const [y, m] = thisMonth().split("-").map(Number);
  return m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, "0")}`;
};

describe("the monthly export, read narrowly", () => {
  it("is the same as reading everything", async () => {
    const c = await asRole("finance");
    const [names, entries, files, repayments, links] = await Promise.all([
      loadExpenseNames(c),
      allRows<EntryRow>((from, to) => c.from("expense_entries").select("*").eq("state", "approved").order("id").range(from, to)),
      allRows<{ id: number; claim_id: number }>((from, to) => c.from("expense_files").select("id, claim_id").order("id").range(from, to)),
      allRows<RepaymentRow>((from, to) => c.from("expense_repayments").select("*").order("id").range(from, to)),
      allRows<RepaymentLink & { id: number }>((from, to) => c.from("expense_repayment_claims").select("id, repayment_id, claim_id, amount_cents").order("id").range(from, to)),
    ]);
    const fileCount = new Map<number, number>();
    for (const f of files) fileCount.set(f.claim_id, (fileCount.get(f.claim_id) ?? 0) + 1);
    expect(entries.length).toBeGreaterThan(0);
    for (const month of [thisMonth(), lastMonth()]) {
      const full = buildMonthExport(month, entries, fileCount, repayments, links, {
        personName: names.personName,
        accountName: names.accountName,
        categoryName: names.categoryName,
        fundName: names.fundName,
        paidTo: (e) => paidToText(e, names),
      });
      const { data: narrow } = await loadMonthExport(c, month);
      expect(narrow).toEqual(full);
    }
  });
});
