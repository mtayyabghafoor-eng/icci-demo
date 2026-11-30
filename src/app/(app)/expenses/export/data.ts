// Loading one month's file (slice P5.5): the approved entries, the receipt
// file counts and the repayments, then the three parts are built by
// src/lib/expenses/export.ts. Runs as the signed-in admin.
//
// G6 (30 Nov 2026, the Round F6 item left over): only what the month needs
// is read, not every year's rows: the entries approved around that month,
// the claims its corrections change (with their other corrections, to find
// the values just before each one), the receipt counts of those claims, and
// the repayments recorded or withdrawn around that month. The exact month
// (in Irish time) is still decided by src/lib/expenses/export.ts.
import type { SupabaseClient } from "@supabase/supabase-js";
import type { EntryRow } from "@/lib/expenses/claims";
import { monthRange } from "@/lib/expenses/claims";
import { buildMonthExport, type RepaymentLink, type RepaymentRow } from "@/lib/expenses/export";
import { allRows } from "@/lib/supabase/all-rows";
import { loadExpenseNames, paidToText } from "../data";

/** The month's first and next month's first day, each a day wider, as UTC times (Irish time is UTC or UTC+1). */
export function monthWindow(month: string): { from: string; to: string } | null {
  const r = monthRange(month);
  if (!r) return null;
  const day = 86_400_000;
  return {
    from: new Date(Date.parse(`${r.from}T00:00:00Z`) - day).toISOString(),
    to: new Date(Date.parse(`${r.to}T00:00:00Z`) + day).toISOString(),
  };
}

const CHUNK = 200;
const chunks = <T,>(list: T[]): T[][] => Array.from({ length: Math.ceil(list.length / CHUNK) }, (_, i) => list.slice(i * CHUNK, i * CHUNK + CHUNK));

export async function loadMonthExport(supabase: SupabaseClient, month: string) {
  const w = monthWindow(month) ?? { from: "1970-01-01T00:00:00Z", to: "1970-01-02T00:00:00Z" };
  const [names, around, repayments] = await Promise.all([
    loadExpenseNames(supabase),
    allRows<EntryRow>((from, to) =>
      supabase.from("expense_entries").select("*").eq("state", "approved").gte("approved_at", w.from).lt("approved_at", w.to).order("id").range(from, to),
    ),
    allRows<RepaymentRow>((from, to) =>
      supabase
        .from("expense_repayments")
        .select("*")
        .or(`and(created_at.gte.${w.from},created_at.lt.${w.to}),and(withdrawn_at.gte.${w.from},withdrawn_at.lt.${w.to})`)
        .order("id")
        .range(from, to),
    ),
  ]);

  // The claims this month's corrections change, and every approved correction of them.
  const corrected = [...new Set(around.filter((e) => e.kind === "correction" && e.corrects_id).map((e) => e.corrects_id!))];
  const related: EntryRow[] = [];
  for (const ids of chunks(corrected)) {
    const list = ids.join(",");
    related.push(
      ...(await allRows<EntryRow>((from, to) =>
        supabase.from("expense_entries").select("*").eq("state", "approved").or(`id.in.(${list}),corrects_id.in.(${list})`).order("id").range(from, to),
      )),
    );
  }
  const byId = new Map<number, EntryRow>();
  for (const e of [...around, ...related]) byId.set(e.id, e);
  const entries = [...byId.values()].sort((a, b) => a.id - b.id);

  const claimIds = entries.filter((e) => e.kind === "claim").map((e) => e.id);
  const files: { claim_id: number }[] = [];
  for (const ids of chunks(claimIds)) {
    files.push(...(await allRows<{ id: number; claim_id: number }>((from, to) => supabase.from("expense_files").select("id, claim_id").in("claim_id", ids).order("id").range(from, to))));
  }
  const links: (RepaymentLink & { id: number })[] = [];
  for (const ids of chunks(repayments.map((r) => r.id))) {
    links.push(
      ...(await allRows<RepaymentLink & { id: number }>((from, to) =>
        supabase.from("expense_repayment_claims").select("id, repayment_id, claim_id, amount_cents").in("repayment_id", ids).order("id").range(from, to),
      )),
    );
  }

  const fileCount = new Map<number, number>();
  for (const f of files) fileCount.set(f.claim_id, (fileCount.get(f.claim_id) ?? 0) + 1);
  const data = buildMonthExport(month, entries, fileCount, repayments, links, {
    personName: names.personName,
    accountName: names.accountName,
    categoryName: names.categoryName,
    fundName: names.fundName,
    paidTo: (e) => paidToText(e, names),
  });
  return { data, names, entries };
}
